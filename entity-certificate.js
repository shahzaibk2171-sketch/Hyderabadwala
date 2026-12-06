(function () {
  function getCategory() {
    var m = (typeof currentUser !== 'undefined' && currentUser && currentUser.user_metadata) ? currentUser.user_metadata.account_type : null;
    if (m === 'team' || m === 'organization' || m === 'person') return m;
    var s = localStorage.getItem('hyderabadwala_account_type');
    return (s === 'team' || s === 'organization') ? s : 'person';
  }

  function addCategoryDropdowns() {
    var townSel = document.getElementById('authHomeZone');
    if (townSel && townSel.parentNode && !document.getElementById('hwAccTypeBox')) {
      var div = document.createElement('div');
      div.id = 'hwAccTypeBox';
      div.className = 'mb-3';
      div.innerHTML = '<label class="block text-xs font-extrabold text-slate-700 mb-1">Account Category *</label>' +
        '<select id="hwAccTypeSelect" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900">' +
        '<option value="person">Person (Normal Citizen - Gets Hero Card)</option>' +
        '<option value="team">Team (Community / Unofficial Team - Gets Certificate)</option>' +
        '<option value="organization">Organization (Official Organization - Gets Certificate)</option>' +
        '</select>';
      townSel.parentNode.parentNode.insertBefore(div, townSel.parentNode);
    }

    var pt = document.getElementById('profileHomeZone');
    if (pt && pt.parentNode && !document.getElementById('hwProfileAccBox')) {
      var cur = getCategory();
      var pdiv = document.createElement('div');
      pdiv.id = 'hwProfileAccBox';
      pdiv.className = 'mt-3';
      pdiv.innerHTML = '<label class="block text-xs font-extrabold text-slate-700 mb-1">Account Category</label>' +
        '<select id="hwProfileAccSelect" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900">' +
        '<option value="person"' + (cur === 'person' ? ' selected' : '') + '>Person (Hero Card)</option>' +
        '<option value="team"' + (cur === 'team' ? ' selected' : '') + '>Team (Official Certificate)</option>' +
        '<option value="organization"' + (cur === 'organization' ? ' selected' : '') + '>Organization (Official Certificate)</option>' +
        '</select>';
      pt.parentNode.appendChild(pdiv);
      document.getElementById('hwProfileAccSelect').addEventListener('change', function (e) {
        var val = e.target.value;
        localStorage.setItem('hyderabadwala_account_type', val);
        if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
          supabaseClient.auth.updateUser({ data: { account_type: val } });
        }
      });
    }

    var af = document.getElementById('authForm');
    if (af && !af.dataset.hwBound) {
      af.dataset.hwBound = '1';
      af.addEventListener('submit', function () {
        var sel = document.getElementById('hwAccTypeSelect');
        if (sel && sel.value) {
          localStorage.setItem('hyderabadwala_account_type', sel.value);
          setTimeout(function () {
            if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
              supabaseClient.auth.updateUser({ data: { account_type: sel.value } });
            }
          }, 1500);
        }
      });
    }
  }

  function makeCertificate(name, points, town, reported, resolved, cat) {
    var c = document.createElement('canvas');
    c.width = 1280;
    c.height = 900;
    var ctx = c.getContext('2d');
    var isOrg = cat === 'organization';

    ctx.fillStyle = isOrg ? '#0A1628' : '#064E3B';
    ctx.fillRect(0, 0, 1280, 900);
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(42, 42, 1196, 816);
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 6;
    ctx.strokeRect(58, 58, 1164, 784);

    ctx.fillStyle = isOrg ? '#0F172A' : '#065F46';
    ctx.fillRect(390, 96, 500, 44);
    ctx.fillStyle = '#FBBF24';
    ctx.font = '800 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isOrg ? 'AUTHORIZED ORGANIZATION RECOGNITION' : 'COMMUNITY TEAM CIVIC RECOGNITION', 640, 124);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 46px sans-serif';
    ctx.fillText('Certificate of Civic Appreciation', 640, 200);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 20px sans-serif';
    ctx.fillText('Awarded by Hyderabadwala Independent Civic Platform • ' + town + ', Hyderabad', 640, 245);

    ctx.fillStyle = isOrg ? '#B45309' : '#059669';
    ctx.font = '800 16px sans-serif';
    ctx.fillText(isOrg ? 'PROUDLY PRESENTED TO ORGANIZATION' : 'PROUDLY PRESENTED TO CIVIC TEAM', 640, 315);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 50px sans-serif';
    ctx.fillText(name, 640, 382);
    ctx.fillStyle = '#334155';
    ctx.font = '500 20px sans-serif';
    ctx.fillText('For verified civic action, street reporting, and community accountability (' + points + ' Pts).', 640, 438);

    var boxes = [
      { l: 'CIVIC POINTS', v: String(points), col: '#D97706' },
      { l: 'ISSUES REPORTED', v: String(reported), col: '#0F172A' },
      { l: 'ISSUES RESOLVED', v: String(resolved), col: '#059669' }
    ];
    for (var i = 0; i < boxes.length; i++) {
      var bx = 170 + i * 325;
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(bx, 490, 290, 145);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, 490, 290, 145);
      ctx.fillStyle = '#64748B';
      ctx.font = '700 15px sans-serif';
      ctx.fillText(boxes[i].l, bx + 145, 535);
      ctx.fillStyle = boxes[i].col;
      ctx.font = '800 52px sans-serif';
      ctx.fillText(boxes[i].v, bx + 145, 598);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = 'italic 700 24px sans-serif';
    ctx.fillText('Hafiz Shahzaib Hussain Korai', 130, 735);
    ctx.fillStyle = '#64748B';
    ctx.font = '700 14px sans-serif';
    ctx.fillText('FOUNDER • HYDERABADWALA.VERCEL.APP', 130, 768);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#B45309';
    ctx.font = '800 16px sans-serif';
    ctx.fillText('VERIFIED BY HYDERABADWALA', 1150, 735);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 14px sans-serif';
    ctx.fillText('Issued: ' + new Date().toLocaleDateString('en-PK'), 1150, 768);

    return new Promise(function (resolve) {
      c.toBlob(function (blob) {
        resolve({
          dataUrl: c.toDataURL('image/png'),
          file: new File([blob], 'Hyderabadwala-' + cat + '-Certificate.png', { type: 'image/png' })
        });
      }, 'image/png');
    });
  }

  var origOpen = window.openHeroCardModal;
  window.openHeroCardModal = async function () {
    var cat = getCategory();
    if (cat === 'person' && typeof origOpen === 'function') return origOpen();
    if (typeof currentUser === 'undefined' || !currentUser) return;

    var res = await supabaseClient.from('citizen_profiles').select('points, full_name, home_zone').eq('id', currentUser.id).maybeSingle();
    var fp = res && res.data;
    var pts = Number((fp && fp.points) || (typeof currentProfile !== 'undefined' && currentProfile && currentProfile.points) || 0);
    var nm = (fp && fp.full_name) || (typeof getDisplayNameForUser === 'function' ? getDisplayNameForUser() : 'Hyderabad Partner');
    var tw = typeof normalizeTown === 'function' ? normalizeTown((fp && fp.home_zone) || 'Qasimabad') : 'Hyderabad';
    var st = typeof computeHeroStatsForPerson === 'function' ? computeHeroStatsForPerson(currentUser.id, nm) : { reported: 0, resolved: 0 };

    var out = await makeCertificate(nm, pts, tw, st.reported, st.resolved, cat);
    currentHeroCardDataUrl = out.dataUrl;
    currentHeroCardFile = out.file;
    var img = document.getElementById('heroCardPreviewImg');
    if (img) img.src = out.dataUrl;
    var modal = document.getElementById('heroCardModal');
    if (modal) modal.classList.remove('hidden');
  };

  setInterval(addCategoryDropdowns, 700);
})();
