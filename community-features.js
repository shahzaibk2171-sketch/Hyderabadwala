(function () {
  var cachedEntities = [];
  var cachedMemberships = [];

  async function syncCommunityData() {
    if (typeof supabaseClient === 'undefined') return;
    try {
      var mRes = await supabaseClient.from('entity_memberships').select('*');
      if (mRes && Array.isArray(mRes.data)) cachedMemberships = mRes.data;

      // Sync current user's entity profile into citizen_profiles if Team/Org
      if (typeof currentUser !== 'undefined' && currentUser && currentUser.user_metadata) {
        var meta = currentUser.user_metadata;
        if (meta.account_type === 'team' || meta.account_type === 'organization') {
          var eName = (typeof getDisplayNameForUser === 'function' ? getDisplayNameForUser() : '') || meta.full_name || 'Hyderabad Entity';
          await supabaseClient.from('entity_memberships').upsert({
            member_id: currentUser.id,
            member_name: eName,
            entity_id: currentUser.id,
            entity_name: eName,
            entity_type: meta.account_type,
            status: 'owner'
          }, { onConflict: 'member_id,entity_id' });
        }
      }

      // Extract unique Teams & Organizations
      var map = {};
      cachedMemberships.forEach(function (row) {
        if (row.entity_id && row.entity_name) {
          map[row.entity_id] = { id: row.entity_id, name: row.entity_name, type: row.entity_type || 'organization' };
        }
      });
      cachedEntities = Object.values(map);
    } catch (_) {}
  }

  function injectProfileMembershipUI() {
    var pt = document.getElementById('profileHomeZone');
    if (!pt || !pt.parentNode || typeof currentUser === 'undefined' || !currentUser) return;
    if (document.getElementById('hwMembershipBox')) return;

    var box = document.createElement('div');
    box.id = 'hwMembershipBox';
    box.className = 'mt-3 p-3 rounded-xl border border-slate-200 bg-slate-50';
    box.innerHTML = '<div class="text-xs font-extrabold text-slate-800 mb-1.5">Team / Organization Membership</div><div id="hwMembershipInner" class="text-xs text-slate-600">Loading...</div>';
    pt.parentNode.appendChild(box);
    refreshMembershipBox();
  }

  async function refreshMembershipBox() {
    var inner = document.getElementById('hwMembershipInner');
    if (!inner || typeof currentUser === 'undefined' || !currentUser) return;
    await syncCommunityData();

    var meta = currentUser.user_metadata || {};
    var accType = meta.account_type || localStorage.getItem('hyderabadwala_account_type') || 'person';

    // CASE A: Team or Organization Owner -> Show Incoming Member Requests
    if (accType === 'team' || accType === 'organization') {
      var incoming = cachedMemberships.filter(function (r) {
        return r.entity_id === currentUser.id && r.member_id !== currentUser.id;
      });
      var pending = incoming.filter(function (r) { return r.status === 'pending'; });
      var approved = incoming.filter(function (r) { return r.status === 'approved'; });

      var html = '<div class="font-bold text-emerald-700 mb-2">Active Members: ' + approved.length + '</div>';
      if (pending.length === 0) {
        html += '<div class="text-slate-500">No pending member join requests right now.</div>';
      } else {
        pending.forEach(function (req) {
          html += '<div class="flex items-center justify-between bg-white p-2 rounded-lg border border-slate-200 mb-1.5">' +
            '<span class="font-bold text-slate-800">' + req.member_name + '</span>' +
            '<div class="flex gap-1">' +
              '<button type="button" data-mid="' + req.id + '" data-act="approved" class="hwMemActionBtn px-2 py-1 rounded bg-emerald-600 text-white font-bold">Approve</button>' +
              '<button type="button" data-mid="' + req.id + '" data-act="rejected" class="hwMemActionBtn px-2 py-1 rounded bg-rose-600 text-white font-bold">Reject</button>' +
            '</div></div>';
        });
      }
      inner.innerHTML = html;

      inner.querySelectorAll('.hwMemActionBtn').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var id = btn.getAttribute('data-mid');
          var act = btn.getAttribute('data-act');
          await supabaseClient.from('entity_memberships').update({ status: act }).eq('id', id);
          if (typeof showToast === 'function') showToast('Member request ' + act + '!', 'success');
          refreshMembershipBox();
        });
      });
      return;
    }
    // CASE B: Normal Person -> Show Approved Affiliation OR Join Request Form
    var myRows = cachedMemberships.filter(function (r) { return r.member_id === currentUser.id && r.status !== 'owner'; });
    var approvedRow = myRows.find(function (r) { return r.status === 'approved'; });
    var pendingRow = myRows.find(function (r) { return r.status === 'pending'; });

    if (approvedRow) {
      inner.innerHTML = '<div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-extrabold">✓ Member of ' + approvedRow.entity_name + '</div>';
    } else if (pendingRow) {
      inner.innerHTML = '<div class="text-amber-700 font-bold">⏳ Join request pending approval from <span class="underline">' + pendingRow.entity_name + '</span></div>';
    } else if (cachedEntities.length === 0) {
      inner.innerHTML = '<div class="text-slate-500">No Teams or Organizations registered yet.</div>';
    } else {
      var opts = cachedEntities.map(function (ent) {
        return '<option value="' + ent.id + '" data-name="' + ent.name + '" data-type="' + ent.type + '">' + ent.name + ' (' + ent.type.toUpperCase() + ')</option>';
      }).join('');
      inner.innerHTML =
        '<select id="hwJoinEntitySelect" class="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800 mb-2">' + opts + '</select>' +
        '<button type="button" id="hwSendJoinBtn" class="w-full py-2 rounded-lg bg-slate-900 text-white font-bold hover:bg-slate-800">Send Member Join Request</button>';

      document.getElementById('hwSendJoinBtn').addEventListener('click', async function () {
        var sel = document.getElementById('hwJoinEntitySelect');
        var opt = sel.options[sel.selectedIndex];
        var myName = (typeof getDisplayNameForUser === 'function' ? getDisplayNameForUser() : '') || 'Hyderabad Citizen';
        var { error } = await supabaseClient.from('entity_memberships').insert({
          member_id: currentUser.id,
          member_name: myName,
          entity_id: sel.value,
          entity_name: opt.getAttribute('data-name'),
          entity_type: opt.getAttribute('data-type'),
          status: 'pending'
        });
        if (error) {
          if (typeof showToast === 'function') showToast(error.message, 'error');
        } else {
          if (typeof showToast === 'function') showToast('Join request sent to ' + opt.getAttribute('data-name') + '!', 'success');
          refreshMembershipBox();
        }
      });
    }
  }
  
  function buildGoogleMapsUrl(lat, lng) {
  var u = new URL('https://google.com');
  u.searchParams.set('api', '1');
  u.searchParams.set('query', lat + ',' + lng);
  return u.toString();
}
  // 2. OPTIONAL DESCRIPTION FIELD IN REPORT MODAL
  function injectReportDescriptionField() {
    var catSel = document.getElementById('reportCategory');
    if (!catSel || !catSel.parentNode || document.getElementById('hwReportDescBox')) return;

    var wrap = document.createElement('div');
    wrap.id = 'hwReportDescBox';
    wrap.className = 'mt-3';
    wrap.innerHTML =
      '<label class="block text-xs font-semibold text-slate-700 mb-1">Gali / Landmark & Issue Details (Optional)</label>' +
      '<textarea id="reportDescriptionInput" rows="2" placeholder="e.g. Gali #4 near Al-Madina Bakery, water standing for 3 days..." class="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 focus:outline-none focus:border-emerald-600"></textarea>';
    catSel.parentNode.appendChild(wrap);

    var repForm = document.getElementById('reportForm');
    if (repForm && !repForm.dataset.descHooked) {
      repForm.dataset.descHooked = '1';
      repForm.addEventListener('submit', function () {
        var descVal = (document.getElementById('reportDescriptionInput')?.value || '').trim();
        if (!descVal || typeof supabaseClient === 'undefined') return;
        setTimeout(async function () {
          var q = await supabaseClient.from('civic_reports').select('id').order('created_at', { ascending: false }).limit(1);
          if (q && q.data && q.data[0]) {
            await supabaseClient.from('civic_reports').update({ description: descVal }).eq('id', q.data[0].id);
          }
        }, 2500);
      });
    }
  }

  // 3. ENHANCE FEED CARDS & MAP POPUPS WITH DESCRIPTION, MEMBER BADGE & GOOGLE MAPS LINK
  function enhanceCardsAndPopups() {
    if (!Array.isArray(window.allReports) && typeof allReports === 'undefined') return;
    var list = typeof allReports !== 'undefined' ? allReports : [];

    // Add Google Maps link inside any open MapLibre popup
    document.querySelectorAll('.maplibregl-popup-content').forEach(function (pop) {
      if (pop.dataset.gmapAdded === '1') return;
      var btn = pop.querySelector('button[onclick*="scrollToReportCard"]');
      if (!btn) return;
      var match = (btn.getAttribute('onclick') || '').match(/'([^']+)'/);
      if (!match) return;
      var rep = list.find(function (r) { return String(r.id) === String(match[1]); });
      if (!rep) return;
      var lat = parseFloat(rep.lat ?? rep.latitude);
      var lng = parseFloat(rep.lng ?? rep.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      pop.dataset.gmapAdded = '1';
      var a = document.createElement('a');
     a.href = buildGoogleMapsUrl(lat, lng);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = '📍 Open in Google Maps';
      a.style.cssText = 'display:block;text-align:center;margin-top:5px;background:#0f172a;color:#fff;border-radius:6px;padding:6px;font-size:11px;font-weight:800;text-decoration:none;';
      btn.parentNode.appendChild(a);
    });

    // Enhance Report Cards in Feed with Description + Member Badge + Google Maps button
    list.forEach(function (r) {
      var locateBtn = document.querySelector('button[onclick*="focusReportOnMap(\'' + r.id + '\')"]');
      if (!locateBtn || !locateBtn.parentNode) return;
      var card = locateBtn.closest('article, div.rounded-2xl, div.bg-white');
      if (!card || card.dataset.hwEnhanced === '1') return;
      card.dataset.hwEnhanced = '1';

      // Show Approved Team/Org Badge if reporter is an approved member
      if (r.user_id) {
        var mem = cachedMemberships.find(function (m) {
          return String(m.member_id) === String(r.user_id) && m.status === 'approved';
        });
        if (mem) {
          var badge = document.createElement('div');
          badge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold mt-1';
          badge.textContent = '✓ Member of ' + mem.entity_name;
          locateBtn.parentNode.parentNode.insertBefore(badge, locateBtn.parentNode);
        }
      }

      // Show Optional Description if present
      if (r.description && String(r.description).trim()) {
        var descP = document.createElement('p');
        descP.className = 'text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5 mt-2';
        descP.textContent = String(r.description).trim();
        locateBtn.parentNode.parentNode.insertBefore(descP, locateBtn.parentNode);
      }

      // Add 1-Click Google Maps Exact Coordinates Button
      var lat = parseFloat(r.lat ?? r.latitude);
      var lng = parseFloat(r.lng ?? r.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        var gLink = document.createElement('a');
       gLink.href gLink.href = buildGoogleMapsUrl(lat, lng);
        gLink.target = '_blank';
        gLink.rel = 'noopener noreferrer';
        gLink.className = 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800';
        gLink.textContent = '📍 Google Maps';
        locateBtn.parentNode.appendChild(gLink);
      }
    });
  }

  syncCommunityData();
  setInterval(function () {
    injectProfileMembershipUI();
    injectReportDescriptionField();
    enhanceCardsAndPopups();
  }, 900);
})();
