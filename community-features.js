(function () {
  function getEntityMeta() {
    var m = (typeof currentUser !== 'undefined' && currentUser && currentUser.user_metadata) ? currentUser.user_metadata : {};
    var type = m.account_type || localStorage.getItem('hyderabadwala_account_type') || 'person';
    return {
      account_type: (type === 'team' || type === 'organization') ? type : 'person',
      org_type: m.org_type || localStorage.getItem('hyderabadwala_org_type') || '',
      team_size: m.team_size || localStorage.getItem('hyderabadwala_team_size') || '',
      about_entity: m.about_entity || localStorage.getItem('hyderabadwala_about_entity') || ''
    };
  }

  function renderExtraFields(prefix, container, typeVal, saved) {
    if (!container) return;
    if (typeVal === 'team') {
      container.innerHTML =
        '<div class="mt-2.5">' +
          '<label class="block text-xs font-semibold text-slate-700 mb-1">How many members are in your team? *</label>' +
          '<input id="' + prefix + 'TeamSize" type="text" placeholder="e.g. 12 Members" value="' + (saved.team_size || '') + '" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 focus:outline-none focus:border-emerald-600" />' +
        '</div>' +
        '<div class="mt-2.5">' +
          '<label class="block text-xs font-semibold text-slate-700 mb-1">About your Team *</label>' +
          '<textarea id="' + prefix + 'About" rows="2" placeholder="Briefly describe your team mission & area in Hyderabad..." class="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 focus:outline-none focus:border-emerald-600">' + (saved.about_entity || '') + '</textarea>' +
        '</div>';
    } else if (typeVal === 'organization') {
      var ot = saved.org_type || 'NGO / Welfare Trust';
      container.innerHTML =
        '<div class="mt-2.5">' +
          '<label class="block text-xs font-semibold text-slate-700 mb-1">Organization Category *</label>' +
          '<select id="' + prefix + 'OrgType" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 focus:outline-none focus:border-emerald-600">' +
            '<option value="NGO / Welfare Trust"' + (ot === 'NGO / Welfare Trust' ? ' selected' : '') + '>NGO / Welfare Trust</option>' +
            '<option value="Orphanage / Shelter"' + (ot === 'Orphanage / Shelter' ? ' selected' : '') + '>Orphanage / Shelter</option>' +
            '<option value="Educational Institute"' + (ot === 'Educational Institute' ? ' selected' : '') + '>Educational Institute</option>' +
            '<option value="Youth / Civic Society"' + (ot === 'Youth / Civic Society' ? ' selected' : '') + '>Youth / Civic Society</option>' +
            '<option value="Medical / Blood Bank"' + (ot === 'Medical / Blood Bank' ? ' selected' : '') + '>Medical / Blood Bank</option>' +
            '<option value="Other Organization"' + (ot === 'Other Organization' ? ' selected' : '') + '>Other Organization</option>' +
          '</select>' +
        '</div>' +
        '<div class="mt-2.5">' +
          '<label class="block text-xs font-semibold text-slate-700 mb-1">About your Organization *</label>' +
          '<textarea id="' + prefix + 'About" rows="2" placeholder="Briefly describe your organization work & registration..." class="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 focus:outline-none focus:border-emerald-600">' + (saved.about_entity || '') + '</textarea>' +
        '</div>';
    } else {
      container.innerHTML = '';
    }
  }
  function addCategoryDropdowns() {
    var townSel = document.getElementById('authHomeZone');
    if (townSel && townSel.parentNode && !document.getElementById('hwAccTypeBox')) {
      var div = document.createElement('div');
      div.id = 'hwAccTypeBox';
      div.className = 'mb-3';
      div.innerHTML =
        '<label class="block text-xs font-semibold text-slate-700 mb-1">Account Category *</label>' +
        '<select id="hwAccTypeSelect" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 focus:outline-none focus:border-emerald-600">' +
          '<option value="person">Person (Normal Citizen)</option>' +
          '<option value="team">Team (Community / Unofficial Team)</option>' +
          '<option value="organization">Organization (Official / Authorized Organization)</option>' +
        '</select>' +
        '<div id="hwSignupExtraFields"></div>';
      townSel.parentNode.parentNode.insertBefore(div, townSel.parentNode);

      document.getElementById('hwAccTypeSelect').addEventListener('change', function (e) {
        renderExtraFields('hwSignup', document.getElementById('hwSignupExtraFields'), e.target.value, {});
      });
    }

    var pt = document.getElementById('profileHomeZone');
    if (pt && pt.parentNode && !document.getElementById('hwProfileAccBox')) {
      var meta = getEntityMeta();
      var pdiv = document.createElement('div');
      pdiv.id = 'hwProfileAccBox';
      pdiv.className = 'mt-3';
      pdiv.innerHTML =
        '<label class="block text-xs font-semibold text-slate-700 mb-1">Account Category</label>' +
        '<select id="hwProfileAccSelect" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 focus:outline-none focus:border-emerald-600">' +
          '<option value="person"' + (meta.account_type === 'person' ? ' selected' : '') + '>Person (Normal Citizen)</option>' +
          '<option value="team"' + (meta.account_type === 'team' ? ' selected' : '') + '>Team (Community / Unofficial Team)</option>' +
          '<option value="organization"' + (meta.account_type === 'organization' ? ' selected' : '') + '>Organization (Official / Authorized Organization)</option>' +
        '</select>' +
        '<div id="hwProfileExtraFields"></div>';
      pt.parentNode.appendChild(pdiv);

      var pExtra = document.getElementById('hwProfileExtraFields');
      renderExtraFields('hwProf', pExtra, meta.account_type, meta);

      async function saveProfileMeta() {
        var val = document.getElementById('hwProfileAccSelect').value;
        var orgT = document.getElementById('hwProfOrgType') ? document.getElementById('hwProfOrgType').value : '';
        var teamS = document.getElementById('hwProfTeamSize') ? document.getElementById('hwProfTeamSize').value.trim() : '';
        var abt = document.getElementById('hwProfAbout') ? document.getElementById('hwProfAbout').value.trim() : '';

        localStorage.setItem('hyderabadwala_account_type', val);
        localStorage.setItem('hyderabadwala_org_type', orgT);
        localStorage.setItem('hyderabadwala_team_size', teamS);
        localStorage.setItem('hyderabadwala_about_entity', abt);

        if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
          await supabaseClient.auth.updateUser({
            data: { account_type: val, org_type: orgT, team_size: teamS, about_entity: abt }
          });
        }
      }

      document.getElementById('hwProfileAccSelect').addEventListener('change', function (e) {
        renderExtraFields('hwProf', pExtra, e.target.value, getEntityMeta());
        pExtra.querySelectorAll('input, select, textarea').forEach(function (el) {
          el.addEventListener('change', saveProfileMeta);
        });
        saveProfileMeta();
      });
      pExtra.querySelectorAll('input, select, textarea').forEach(function (el) {
        el.addEventListener('change', saveProfileMeta);
      });
    }

    var af = document.getElementById('authForm');
    if (af && !af.dataset.hwBound) {
      af.dataset.hwBound = '1';
      af.addEventListener('submit', function () {
        var sel = document.getElementById('hwAccTypeSelect');
        if (sel && sel.value) {
          var val = sel.value;
          var orgT = document.getElementById('hwSignupOrgType') ? document.getElementById('hwSignupOrgType').value : '';
          var teamS = document.getElementById('hwSignupTeamSize') ? document.getElementById('hwSignupTeamSize').value.trim() : '';
          var abt = document.getElementById('hwSignupAbout') ? document.getElementById('hwSignupAbout').value.trim() : '';

          localStorage.setItem('hyderabadwala_account_type', val);
          localStorage.setItem('hyderabadwala_org_type', orgT);
          localStorage.setItem('hyderabadwala_team_size', teamS);
          localStorage.setItem('hyderabadwala_about_entity', abt);

          setTimeout(function () {
            if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
              supabaseClient.auth.updateUser({
                data: { account_type: val, org_type: orgT, team_size: teamS, about_entity: abt }
              });
            }
          }, 1500);
        }
      });
    }
  }
  function makeCertificate(name, points, town, reported, resolved, meta) {
    var c = document.createElement('canvas');
    c.width = 1280;
    c.height = 900;
    var ctx = c.getContext('2d');
    var isOrg = meta.account_type === 'organization';

    ctx.fillStyle = isOrg ? '#0A1628' : '#064E3B';
    ctx.fillRect(0, 0, 1280, 900);
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(42, 42, 1196, 816);
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 6;
    ctx.strokeRect(58, 58, 1164, 784);

    ctx.fillStyle = isOrg ? '#0F172A' : '#065F46';
    ctx.fillRect(360, 96, 560, 44);
    ctx.fillStyle = '#FBBF24';
    ctx.font = '700 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      isOrg ? ('AUTHORIZED ORGANIZATION • ' + (meta.org_type || 'OFFICIAL BODY').toUpperCase()) : ('CIVIC TEAM • ' + (meta.team_size || 'COMMUNITY SQUAD').toUpperCase()),
      640, 124
    );

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 46px sans-serif';
    ctx.fillText('Certificate of Civic Appreciation', 640, 200);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 20px sans-serif';
    ctx.fillText('Awarded by Hyderabadwala Independent Civic Platform • ' + town + ', Hyderabad', 640, 245);

    ctx.fillStyle = isOrg ? '#B45309' : '#059669';
    ctx.font = '700 15px sans-serif';
    ctx.fillText(isOrg ? 'PROUDLY PRESENTED TO ORGANIZATION' : 'PROUDLY PRESENTED TO CIVIC TEAM', 640, 312);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 50px sans-serif';
    ctx.fillText(name, 640, 378);

    ctx.fillStyle = '#334155';
    ctx.font = '500 19px sans-serif';
    var subText = meta.about_entity
      ? meta.about_entity.slice(0, 95)
      : ('For verified civic action, street reporting, and community accountability (' + points + ' Pts).');
    ctx.fillText(subText, 640, 434);

    var boxes = [
      { l: 'TOTAL CIVIC POINTS', v: String(points), col: '#D97706' },
      { l: 'ISSUES REPORTED', v: String(reported), col: '#0F172A' },
      { l: 'ISSUES RESOLVED', v: String(resolved), col: '#059669' }
    ];
    boxes.forEach(function (box, idx) {
      var bx = 170 + idx * 325;
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(bx, 490, 290, 145);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, 490, 290, 145);
      ctx.fillStyle = '#64748B';
      ctx.font = '700 15px sans-serif';
      ctx.fillText(box.l, bx + 145, 535);
      ctx.fillStyle = box.col;
      ctx.font = '800 52px sans-serif';
      ctx.fillText(box.v, bx + 145, 598);
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = 'italic 700 24px sans-serif';
    ctx.fillText('Hafiz Shahzaib Hussain Korai', 130, 735);
    ctx.fillStyle = '#64748B';
    ctx.font = '700 14px sans-serif';
    ctx.fillText('FOUNDER • HYDERABADWALA.VERCEL.APP', 130, 768);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#B45309';
    ctx.font = '700 16px sans-serif';
    ctx.fillText('VERIFIED BY HYDERABADWALA', 1150, 735);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 14px sans-serif';
    ctx.fillText('Issued: ' + new Date().toLocaleDateString('en-PK'), 1150, 768);

    return new Promise(function (resolve) {
      c.toBlob(function (blob) {
        resolve({
          dataUrl: c.toDataURL('image/png'),
          file: new File([blob], 'Hyderabadwala-' + meta.account_type + '-Certificate.png', { type: 'image/png' })
        });
      }, 'image/png');
    });
  }

  var origOpen = window.openHeroCardModal;
  window.openHeroCardModal = async function () {
    var meta = getEntityMeta();
    if (meta.account_type === 'person' && typeof origOpen === 'function') return origOpen();
    if (typeof currentUser === 'undefined' || !currentUser) return;

    var res = await supabaseClient.from('citizen_profiles').select('points, full_name, home_zone').eq('id', currentUser.id).maybeSingle();
    var fp = res && res.data;
    var ownPts = Number((fp && fp.points) || (typeof currentProfile !== 'undefined' && currentProfile && currentProfile.points) || 0);

    var membersPts = 0;
    try {
      var mRes = await supabaseClient
        .from('entity_memberships')
        .select('member_id')
        .eq('entity_id', currentUser.id)
        .eq('status', 'approved');
      var memberIds = (mRes && Array.isArray(mRes.data))
        ? mRes.data.map(function (r) { return r.member_id; }).filter(function (id) { return id && id !== currentUser.id; })
        : [];
      if (memberIds.length !== 0) {
        var mpRes = await supabaseClient
          .from('citizen_profiles')
          .select('points')
          .in('id', memberIds);
        if (mpRes && Array.isArray(mpRes.data)) {
          membersPts = mpRes.data.reduce(function (sum, row) {
            return sum + Number(row.points || 0);
          }, 0);
        }
      }
    } catch (_) {}

    var pts = ownPts + membersPts;
    var nm = (fp && fp.full_name) || (typeof getDisplayNameForUser === 'function' ? getDisplayNameForUser() : 'Hyderabad Partner');
    var tw = typeof normalizeTown === 'function' ? normalizeTown((fp && fp.home_zone) || 'Qasimabad') : 'Hyderabad';
    var st = typeof computeHeroStatsForPerson === 'function' ? computeHeroStatsForPerson(currentUser.id, nm) : { reported: 0, resolved: 0 };

    var out = await makeCertificate(nm, pts, tw, st.reported, st.resolved, meta);
    currentHeroCardDataUrl = out.dataUrl;
    currentHeroCardFile = out.file;
    var img = document.getElementById('heroCardPreviewImg');
    if (img) img.src = out.dataUrl;
    var modal = document.getElementById('heroCardModal');
    if (modal) modal.classList.remove('hidden');
  };

  setInterval(addCategoryDropdowns, 700);
})();
