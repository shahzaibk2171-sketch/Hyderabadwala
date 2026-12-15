(function () {
  var cachedEntities = [];
  var cachedMemberships = [];
  var pointsByUser = {};

  function buildGoogleMapsUrl(lat, lng) {
    var u = new URL('https://google.com');
    u.pathname = '/maps/search/';
    u.searchParams.set('api', '1');
    u.searchParams.set('query', lat + ',' + lng);
    return u.toString();
  }

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function syncCommunityData() {
    if (typeof supabaseClient === 'undefined') return;
    try {
      var mRes = await supabaseClient.from('entity_memberships').select('*');
      if (mRes && Array.isArray(mRes.data)) cachedMemberships = mRes.data;

      if (typeof currentUser !== 'undefined' && currentUser && currentUser.user_metadata) {
        var meta = currentUser.user_metadata;
        var accType = meta.account_type || localStorage.getItem('hyderabadwala_account_type') || 'person';
        if (accType === 'team' || accType === 'organization') {
          var eName = (typeof getDisplayNameForUser === 'function' ? getDisplayNameForUser() : '') || meta.full_name || 'Hyderabad Partner';
          await supabaseClient.from('entity_memberships').upsert({
            member_id: currentUser.id,
            member_name: eName,
            entity_id: currentUser.id,
            entity_name: eName,
            entity_type: accType,
            status: 'owner'
          }, { onConflict: 'member_id,entity_id' });

          var mRes2 = await supabaseClient.from('entity_memberships').select('*');
          if (mRes2 && Array.isArray(mRes2.data)) cachedMemberships = mRes2.data;
        }
      }

      var pRes = await supabaseClient.from('citizen_profiles').select('id, points');
      pointsByUser = {};
      if (pRes && Array.isArray(pRes.data)) {
        pRes.data.forEach(function (p) {
          pointsByUser[String(p.id)] = Number(p.points || 0);
        });
      }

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

    if (accType === 'team' || accType === 'organization') {
      var incoming = cachedMemberships.filter(function (r) {
        return r.entity_id === currentUser.id && r.member_id !== currentUser.id;
      });
      var pending = incoming.filter(function (r) { return r.status === 'pending'; });
      var approved = incoming.filter(function (r) { return r.status === 'approved'; });

      var ownPts = Number(pointsByUser[String(currentUser.id)] || 0);
      var membersPts = approved.reduce(function (sum, mem) {
        return sum + Number(pointsByUser[String(mem.member_id)] || 0);
      }, 0);
      var totalOrgPts = ownPts + membersPts;

      var html =
        '<div class="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 mb-2">' +
          '<div class="text-[11px] font-bold text-emerald-900">Combined Total: ' + totalOrgPts + ' pts</div>' +
          '<div class="text-[10px] text-emerald-700">Own: ' + ownPts + ' pts + ' + approved.length + ' Members: ' + membersPts + ' pts</div>' +
        '</div>';

      html += '<div class="font-bold text-slate-700 mb-1">Active Members (' + approved.length + ')</div>';
      if (approved.length === 0) {
        html += '<div class="text-slate-500 mb-2">No approved members yet.</div>';
      } else {
        approved.forEach(function (mem) {
          var mPts = Number(pointsByUser[String(mem.member_id)] || 0);
          html += '<div class="flex items-center justify-between bg-white p-2 rounded-lg border border-slate-200 mb-1.5">' +
            '<div><span class="font-bold text-slate-800">' + esc(mem.member_name) + '</span> <span class="text-emerald-700 font-semibold">• ' + mPts + ' pts</span></div>' +
            '<button type="button" data-mid="' + esc(mem.id) + '" data-act="removed" class="hwMemActionBtn px-2 py-1 rounded bg-rose-600 text-white font-bold">Remove</button>' +
          '</div>';
        });
      }

      html += '<div class="font-bold text-slate-700 mt-2 mb-1">Pending Requests (' + pending.length + ')</div>';
      if (pending.length === 0) {
        html += '<div class="text-slate-500">No pending requests right now.</div>';
      } else {
        pending.forEach(function (req) {
          var rPts = Number(pointsByUser[String(req.member_id)] || 0);
          html += '<div class="flex items-center justify-between bg-white p-2 rounded-lg border border-slate-200 mb-1.5">' +
            '<div><span class="font-bold text-slate-800">' + esc(req.member_name) + '</span> <span class="text-slate-500">• ' + rPts + ' pts</span></div>' +
            '<div class="flex gap-1">' +
              '<button type="button" data-mid="' + esc(req.id) + '" data-act="approved" class="hwMemActionBtn px-2 py-1 rounded bg-emerald-600 text-white font-bold">Approve</button>' +
              '<button type="button" data-mid="' + esc(req.id) + '" data-act="rejected" class="hwMemActionBtn px-2 py-1 rounded bg-rose-600 text-white font-bold">Reject</button>' +
            '</div></div>';
        });
      }
      inner.innerHTML = html;

      inner.querySelectorAll('.hwMemActionBtn').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var id = btn.getAttribute('data-mid');
          var act = btn.getAttribute('data-act');
          await supabaseClient.from('entity_memberships').update({ status: act }).eq('id', id);
          if (typeof showToast === 'function') showToast('Member ' + act + '!', 'success');
          refreshMembershipBox();
        });
      });
      return;
    }
    var myRows = cachedMemberships.filter(function (r) { return r.member_id === currentUser.id && r.status !== 'owner'; });
    var approvedRow = myRows.find(function (r) { return r.status === 'approved'; });
    var pendingRow = myRows.find(function (r) { return r.status === 'pending'; });

    if (approvedRow) {
      var myPts = Number(pointsByUser[String(currentUser.id)] || 0);
      inner.innerHTML =
        '<div class="flex items-center justify-between gap-2">' +
          '<div class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-extrabold">✓ ' + esc(approvedRow.entity_name) + ' (' + myPts + ' pts)</div>' +
          '<button type="button" id="hwLeaveEntityBtn" class="px-2 py-1 rounded bg-rose-600 text-white font-bold">Leave</button>' +
        '</div>';
      document.getElementById('hwLeaveEntityBtn').addEventListener('click', async function () {
        await supabaseClient.from('entity_memberships').update({ status: 'removed' }).eq('id', approvedRow.id);
        if (typeof showToast === 'function') showToast('Left ' + approvedRow.entity_name + '. Your points are safe!', 'success');
        refreshMembershipBox();
      });
    } else if (pendingRow) {
      inner.innerHTML = '<div class="text-amber-700 font-bold">⏳ Join request pending approval from <span class="underline">' + esc(pendingRow.entity_name) + '</span></div>';
    } else if (cachedEntities.length === 0) {
      inner.innerHTML = '<div class="text-slate-500">No Teams or Organizations registered yet.</div>';
    } else {
      var opts = cachedEntities.map(function (ent) {
        return '<option value="' + esc(ent.id) + '" data-name="' + esc(ent.name) + '" data-type="' + esc(ent.type) + '">' + esc(ent.name) + ' (' + esc(ent.type.toUpperCase()) + ')</option>';
      }).join('');
      inner.innerHTML =
        '<select id="hwJoinEntitySelect" class="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800 mb-2">' + opts + '</select>' +
        '<button type="button" id="hwSendJoinBtn" class="w-full py-2 rounded-lg bg-slate-900 text-white font-bold hover:bg-slate-800">Send Member Join Request</button>';

      document.getElementById('hwSendJoinBtn').addEventListener('click', async function () {
        var sel = document.getElementById('hwJoinEntitySelect');
        var opt = sel.options[sel.selectedIndex];
        var myName = (typeof getDisplayNameForUser === 'function' ? getDisplayNameForUser() : '') || 'Hyderabad Citizen';
        var existing = myRows.find(function (r) { return r.entity_id === sel.value; });
        var res;
        if (existing) {
          res = await supabaseClient.from('entity_memberships')
            .update({ status: 'pending', member_name: myName })
            .eq('id', existing.id);
        } else {
          res = await supabaseClient.from('entity_memberships').insert({
            member_id: currentUser.id,
            member_name: myName,
            entity_id: sel.value,
            entity_name: opt.getAttribute('data-name'),
            entity_type: opt.getAttribute('data-type'),
            status: 'pending'
          });
        }
        if (res && res.error) {
          if (typeof showToast === 'function') showToast(res.error.message, 'error');
        } else {
          if (typeof showToast === 'function') showToast('Join request sent to ' + opt.getAttribute('data-name') + '!', 'success');
          refreshMembershipBox();
        }
      });
    }
  }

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
        var descEl = document.getElementById('reportDescriptionInput');
        var descVal = descEl ? descEl.value.trim() : '';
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

  function enhanceCardsAndPopups() {
    var list = (typeof allReports !== 'undefined' && Array.isArray(allReports)) ? allReports : [];

    document.querySelectorAll('.maplibregl-popup-content').forEach(function (pop) {
      if (pop.dataset.gmapAdded === '1') return;
      var btn = pop.querySelector('button[onclick*="scrollToReportCard"]');
      if (!btn) return;
      var match = (btn.getAttribute('onclick') || '').match(/'([^']+)'/);
      if (!match) return;
      var rep = list.find(function (r) { return String(r.id) === String(match[1]); });
      if (!rep) return;
      var lat = parseFloat(rep.lat != null ? rep.lat : rep.latitude);
      var lng = parseFloat(rep.lng != null ? rep.lng : rep.longitude);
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

    list.forEach(function (r) {
      var locateBtn = document.querySelector('button[onclick*="focusReportOnMap(\'' + r.id + '\')"]');
      if (!locateBtn || !locateBtn.parentNode) return;
      var card = locateBtn.closest('article, div.rounded-2xl, div.bg-white');
      if (!card || card.dataset.hwEnhanced === '1') return;
      card.dataset.hwEnhanced = '1';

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

      if (r.description && String(r.description).trim()) {
        var descP = document.createElement('p');
        descP.className = 'text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5 mt-2';
        descP.textContent = String(r.description).trim();
        locateBtn.parentNode.parentNode.insertBefore(descP, locateBtn.parentNode);
      }

      var lat = parseFloat(r.lat != null ? r.lat : r.latitude);
      var lng = parseFloat(r.lng != null ? r.lng : r.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        var gLink = document.createElement('a');
        gLink.href = buildGoogleMapsUrl(lat, lng);
        gLink.target = '_blank';
        gLink.rel = 'noopener noreferrer';
        gLink.className = 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800';
        gLink.textContent = '📍 Google Maps';
        locateBtn.parentNode.appendChild(gLink);
      }
    });
  }

    function hookEntityCertificatePoints() {
    var fn = window.openHeroCardModal;
    if (typeof fn !== 'function' || fn.hwTotalHooked) return;
    var wrapped = async function () {
      await fn.apply(this, arguments);
      if (typeof currentUser === 'undefined' || !currentUser) return;
      var meta = currentUser.user_metadata || {};
      var accType = meta.account_type || localStorage.getItem('hyderabadwala_account_type') || 'person';
      if (accType !== 'team' && accType !== 'organization') return;

      await syncCommunityData();
      var ownPts = Number(pointsByUser[String(currentUser.id)] || 0);
      var membersPts = cachedMemberships
        .filter(function (r) {
          return r.entity_id === currentUser.id && r.member_id !== currentUser.id && r.status === 'approved';
        })
        .reduce(function (sum, mem) {
          return sum + Number(pointsByUser[String(mem.member_id)] || 0);
        }, 0);
      var totalPts = ownPts + membersPts;

      var imgEl = document.getElementById('heroCardPreviewImg');
      if (!imgEl || !imgEl.src) return;
      var pic = new Image();
      pic.onload = function () {
        var cv = document.createElement('canvas');
        cv.width = pic.width;
        cv.height = pic.height;
        var cx = cv.getContext('2d');
        cx.drawImage(pic, 0, 0);
        cx.fillStyle = '#F8FAFC';
        cx.fillRect(170, 490, 290, 145);
        cx.strokeStyle = '#CBD5E1';
        cx.lineWidth = 2;
        cx.strokeRect(170, 490, 290, 145);
        cx.textAlign = 'center';
        cx.fillStyle = '#64748B';
        cx.font = '700 15px sans-serif';
        cx.fillText('TOTAL CIVIC POINTS', 315, 535);
        cx.fillStyle = '#D97706';
        cx.font = '800 52px sans-serif';
        cx.fillText(String(totalPts), 315, 598);
        var updatedUrl = cv.toDataURL('image/png');
        imgEl.src = updatedUrl;
        currentHeroCardDataUrl = updatedUrl;
        cv.toBlob(function (blob) {
          if (blob) {
            currentHeroCardFile = new File([blob], 'Hyderabadwala-' + accType + '-Certificate.png', { type: 'image/png' });
          }
        }, 'image/png');
      };
      pic.src = imgEl.src;
    };
    wrapped.hwTotalHooked = true;
    window.openHeroCardModal = wrapped;
  }

  syncCommunityData();
  setInterval(function () {
    injectProfileMembershipUI();
    injectReportDescriptionField();
    enhanceCardsAndPopups();
    hookEntityCertificatePoints();
  }, 900);
})();
