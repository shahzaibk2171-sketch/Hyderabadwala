/**
 * Vercel Serverless Function: /api/verify
 * Verifies uploaded civic issue photos via Groq Vision API.
 * Environment Variables:
 *   - GROQ_API_KEY (required)
 *   - GROQ_MODEL   (optional, defaults to "qwen/qwen3.8-27b")
 */

const ALLOWED_CATEGORIES = [
  'Open Gutter',
  'Broken Road',
  'Garbage Pile',
  'Sewerage Overflow',
  'Broken Street Light',
  'Water Leakage'
];

module.exports = async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const groqApiKey = process.env.GROQ_API_KEY;
  if (!groqApiKey) {
    return res.status(500).json({
      error: 'Server configuration error: GROQ_API_KEY environment variable is not set.'
    });
  }

  const groqModel = process.env.GROQ_MODEL || 'qwen/qwen3.8-27b';

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { imageBase64, categoryHint, language } = body;

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'Missing required field: imageBase64' });
    }

    const imageUrl = imageBase64.startsWith('data:image/')
      ? imageBase64
      : `data:image/jpeg;base64,${imageBase64}`;

    // Guard against unexpectedly large payloads
    if (imageUrl.length > 5 * 1024 * 1024) {
      return res.status(413).json({ error: 'Compressed image payload is too large.' });
    }

    const langInstruction =
      language === 'ur'
        ? 'Write rejection_reason in clear, polite Roman Urdu if rejected. Write summary in crisp English.'
        : 'Write rejection_reason and summary in crisp, clear English.';

    const systemPrompt = [
      'You are a strict civic infrastructure and sanitation verification inspector for Hyderabad, Pakistan.',
      'Analyze the provided photo and determine whether it genuinely depicts a real, outdoor public civic/infrastructure/sanitation issue.',
      'REJECT (is_valid_civic_issue: false) any selfies, portraits, indoor home/office rooms, food, pets, screenshots, memes, blank/dark/unreadable photos, or unrelated objects.',
      'ACCEPT (is_valid_civic_issue: true) outdoor public issues such as open manholes/gutters, broken roads/potholes, roadside garbage piles, sewerage/drainage overflow, broken/damaged street lights, or leaking water pipes.',
      `Allowed categories: ${ALLOWED_CATEGORIES.join(', ')}.`,
      langInstruction,
      'Return ONLY a valid JSON object with these exact keys:',
      '{',
      '  "is_valid_civic_issue": boolean,',
      '  "rejection_reason": string (empty string "" if valid; otherwise clear 1-sentence reason),',
      '  "detected_category": string (must be one of the 6 allowed categories),',
      '  "summary": string (crisp 1-sentence description of the visible civic issue, or "" if rejected)',
      '}'
    ].join('\n');

    const userText = categoryHint
      ? `Inspect this photo. The citizen selected "${categoryHint}" as a hint. Verify authenticity and classify accurately.`
      : 'Inspect this photo, verify if it is a genuine public civic issue, and classify it.';

    const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqApiKey}`
      },
      body: JSON.stringify({
        model: groqModel,
        temperature: 0.1,
        max_tokens: 350,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: userText },
              { type: 'image_url', image_url: { url: imageUrl } }
            ]
          }
        ]
      })
    });

    if (!groqResponse.ok) {
      const errText = await groqResponse.text();
      console.error('Groq API error:', groqResponse.status, errText);
      return res.status(502).json({
        error: `AI verification provider error (${groqResponse.status}).`
      });
    }

    const groqJson = await groqResponse.json();
    const rawContent = groqJson?.choices?.[0]?.message?.content;

    if (!rawContent) {
      return res.status(502).json({ error: 'Empty response from AI verification model.' });
    }

    let parsed;
    try {
      const cleaned = rawContent.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      parsed = JSON.parse(cleaned);
    } catch (parseErr) {
      console.error('Failed to parse AI JSON:', rawContent);
      return res.status(502).json({ error: 'AI returned invalid JSON format.' });
    }

    const isValid = Boolean(parsed.is_valid_civic_issue);
    const detectedCategory = ALLOWED_CATEGORIES.includes(parsed.detected_category)
      ? parsed.detected_category
      : (ALLOWED_CATEGORIES.includes(categoryHint) ? categoryHint : 'Garbage Pile');

    return res.status(200).json({
      is_valid_civic_issue: isValid,
      rejection_reason: isValid
        ? ''
        : (parsed.rejection_reason || 'Photo does not clearly show a public civic or sanitation issue.'),
      detected_category: detectedCategory,
      summary: isValid
        ? (parsed.summary || `${detectedCategory} reported in Hyderabad.`)
        : ''
    });
  } catch (err) {
    console.error('Server error in /api/verify:', err);
    return res.status(500).json({ error: 'Internal server error during verification.' });
  }
};