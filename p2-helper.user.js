// ==UserScript==
// @name         P2 Helper (beta)
// @namespace    p2-helper
// @version      2.1
// @description  Simple phone form for vendor pre-receipts in P2. Never confirms anything.
// @match        https://foodforpeople.primarius.app/primarius/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==
window.P2H_LAUNCHER = true;
/*
 * P2 Helper: Vendor Pre-Receipts
 * Runs inside a logged-in P2 (Primarius) page as a bookmarklet.
 * It creates an UNCONFIRMED vendor pre-receipt and its line items.
 * HARD RULE: it never confirms, receives, converts or approves anything.
 * A person checks and finishes everything in the real P2 screens.
 */
(function () {
  'use strict';
  var BASE = '/primarius';
  // DEMO mode (preview page): fake data, sends nothing.
  var DEMO = !!window.P2H_DEMO;
  // LAUNCHER mode (userscript): show a floating button; open the form when tapped.
  var LAUNCHER = !!window.P2H_LAUNCHER;
  var HOST_OK = DEMO || /primarius\.app$/i.test(location.hostname);
  if (!HOST_OK) { alert('Open P2 and log in first, then open P2 Helper.'); return; }
  if (document.getElementById('p2h-root')) { document.getElementById('p2h-root').style.display = 'block'; return; }
  if (DEMO) {
    window.fetch = demoFetch;
  }
  function demoFetch(url, opts) {
    url = String(url);
    var reply = function (t, u) { return Promise.resolve({ ok: true, status: 200, url: u || url, text: function () { return Promise.resolve(t); } }); };
    if (opts && opts.method === 'POST') {
      if (/(Vendor|FoodDonor)\/\d+\/PreReceipt\/Add/.test(url)) return reply('', location.origin + '/primarius/PreReceipt/1/Edit/');
      if (/Agency\/\d+\/Order\/Add/.test(url)) { window.P2H_DEMO_LINES = 0; return reply('', location.origin + '/primarius/Order/77/Edit/'); }
      if (/GetProductOrderingDetailValues/.test(url)) return reply(JSON.stringify({ Price: 0, ServiceFee: 0.19, UnitWeight: 1, UnitOfMeasureName: 'Pounds' }));
      if (/OrderDetail\/Add/.test(url)) { window.P2H_DEMO_LINES = (window.P2H_DEMO_LINES || 0) + 1; return reply('{"Success":true}'); }
      return reply('{"Success":true}');
    }
    var now = Date.now();
    // Sample history (preview page only).
    var dDate = function (days) { return '/Date(' + (now - days * 864e5) + ')/'; };
    var dOrd = function (id, ref, ag, days, st, type) { return { Id: id, ReferenceCode: ref, AgencyDisp: ag, SystemOrderStatusName: st, SystemOrderTypeName: type || 'Order', PickupDeliveryDate: dDate(days) }; };
    if (/Product\/\d+\/Receipt\/GetIndexData_ProductReceipts/.test(url)) return reply(JSON.stringify({ Data: [{ Id: 9801, ReferenceCode: '2612014', ContributorDisp: '(SampleFarm) Sample Family Farm', DonorInvoiceDate: dDate(12), IsConfirmed: true }] }));
    if (/Product\/\d+\/Order\/GetIndexData_Open/.test(url)) return reply(JSON.stringify({ Data: [dOrd(9702, '2612058', '(PA14) Jefferson', -1, 'DataEntry')] }));
    if (/Product\/\d+\/Order\/GetIndexData_Completed/.test(url)) return reply(JSON.stringify({ Data: [dOrd(9701, '2612041', '(UPA19) St. Vincent de Paul', 5, 'Confirmed')] }));
    if (/Product\/\d+\/InventoryAdjustment\//.test(url)) return reply(JSON.stringify({ Data: [
      { EffectiveOn: dDate(3), AdjustmentReason: 'Waste', Comment: 'Gone bad', Quantity: -8, Weight: -220, WarehouseName: '14th Street - Main', WarehouseLocationName: 'Walk-In', AdjustedBy: 'Sample Person' },
      { EffectiveOn: dDate(4), AdjustmentReason: '08 Transfer To Another Location', Quantity: -10, Weight: -275, WarehouseName: '14th Street - Main', WarehouseLocationName: 'Walk-In', AdjustedBy: 'Sample Person' },
      { EffectiveOn: dDate(4), AdjustmentReason: '09 Transfer From Another Location', Quantity: 10, Weight: 275, WarehouseName: 'Mobile Produce Truck', WarehouseLocationName: 'BULK', AdjustedBy: 'Sample Person' }] }));
    if (/Receipt\/9801\/ReceiptDetail/.test(url)) return reply(JSON.stringify({ Data: [{ ProductRef: 'F2FEggs', ReceivedQuantity: 90, ReceivedWeight: 2475 }] }));
    if (/primarius\/InventoryAdjustment\/GetIndexData_Active/.test(url)) return reply('{"Data":[{"Comment":"Credit Memo CR2612041 for Order 2612041"}]}');
    if (/Agency\/\d+\/CreditMemo\/GetIndexData_Open/.test(url)) return reply('{"Data":[]}');
    if (/Agency\/\d+\/CreditMemo\/GetIndexData_Complete/.test(url)) return reply(JSON.stringify({ Data: [dOrd(9704, 'CR2612041', '', 5, 'Confirmed', 'CreditMemo')] }));
    if (/Agency\/\d+\/Order\/GetIndexData_Open/.test(url)) return reply(JSON.stringify({ Data: [dOrd(9702, '2612058', '', -1, 'DataEntry')] }));
    if (/Agency\/\d+\/Order\/GetIndexData_Completed/.test(url)) return reply(JSON.stringify({ Data: [dOrd(9701, '2612041', '', 5, 'Confirmed'), dOrd(9703, '2611120', '', 35, 'Confirmed')] }));
    if (/Order\/97\d\d\/OrderDetail\/GetIndexData/.test(url)) { var sg = /9704/.test(url) ? -1 : 1; return reply(JSON.stringify({ Data: [
      { ProductRef: 'F2FEggs', ProductName: 'F2F Eggs 15 dz', Quantity: sg * 30, Weight: sg * 825 }].concat(sg < 0 ? [] : [{ ProductRef: 'LDBread', ProductName: 'LD Bread', Quantity: 120, Weight: 120 }]) })); }
    if (/Agency\/GetIndexData_Active/.test(url)) return reply(JSON.stringify({ Data: [
      ['NPN', 'Non-Profit Network'], ['NPNCUNA', 'CUNA (NPN)'], ['NPNMOC', 'Moss Oak Commons'], ['PA05', 'Ink People (NPN)'], ['PA10', 'Humboldt Soups On (NPN)'],
      ['NPNSARMY', 'Salvation Army NPN'], ['NPNTemplate', 'NPN Site'], ['PA14', 'Jefferson'], ['UPA19', 'St. Vincent de Paul'], ['MEV', 'DHHS Mobile Engagement Vehicle'], ['EFR', 'FFP Emergency Food Response'], ['CP', 'Eureka Choice Pantry'], ['Lobby', 'Lobby'], ['BP', 'Backpacks'], ['MPP-WC', 'MPP Willow Creek'], ['SBBEka', 'SBB-Eureka']
    ].map(function (r, i) { return { Id: 300 + i, ReferenceCode: r[0], Name: r[1] }; }) }));
    if (/Agency\/\d+\/Order\/Add/.test(url)) return reply('<form method="post" action="/primarius/Agency/301/Order/Add"><input name="PickupDeliveryDate" value=""><input name="Notes" value=""></form>');
    if (/Order\/\d+\/OrderDetail\/Add/.test(url)) return reply('<form method="post" action="/primarius/Order/77/OrderDetail/Add"><input name="ProductId"><input name="Quantity" value="0"><input name="Price" value="0.00"><input name="ServiceFee" value="0.00"></form>');
    if (/Order\/\d+\/OrderDetail\/GetIndexData/.test(url)) { var nl = []; for (var k = 0; k < (window.P2H_DEMO_LINES || 0); k++) nl.push({ Id: k }); return reply(JSON.stringify({ Data: nl })); }
    if (/Inventory\/GetIndexData_Active/.test(url)) return reply(JSON.stringify({ Data: [
      ['14th Street - Main', 'F2FPotatoes', 'F2F Potatoes', 'Prod ', 12230, 900, 'Pounds', 900, 'Refirgerated'],
      ['14th Street - Main', 'F2FApples', 'F2F Apples', 'Walk-In', 12231, 640, 'Pounds', 640, 'Refirgerated'],
      ['14th Street - Main', 'F2FApples', 'F2F Apples', 'BW Rec', 12232, 300, 'Pounds', 300, 'Refirgerated'],
      ['14th Street - Main', 'F2FEggs', 'F2F Eggs 15 dz', 'Walk-In', 12201, 40, 'Case', 1100, 'Refirgerated'],
      ['14th Street - Main', 'F2FEggs', 'F2F Eggs 15 dz', 'BW Rec', 12240, 12, 'Case', 330, 'Refirgerated'],
      ['2nd Street', 'LDEggs', 'Local Donated Eggs', 'Cooler', 11980, 85, 'Pounds', 85, 'Refirgerated'],
      ['14th Street - Main', 'F2FCarrots', 'F2F Carrots', 'Prod ', 12210, 1800, 'Pounds', 1800, 'Refirgerated'],
      ['14th Street - Main', 'CFProdBeets', 'CalFood Prod Beets', '27-A', 12188, 60, 'Case', 1500, 'Dry'],
      ['14th Street - Main', 'PGERamen3', 'PG&E Ramen 3 oz', 'PW Hold', 12150, 300, 'Case', 2700, 'Dry'],
      ['14th Street - Main', 'USDAChicken', 'USDA Chicken Leg Qtrs', 'Freezer', 12177, 38, 'Case', 1520, 'Frozen'],
      ['CNP at 14th', 'CNPBread20', 'CNP Bread 20 oz', 'CNP Ground', 11857, 492, 'Each', 615, 'Dry'],
      ['SP Delivery Truck', 'PGERamen3', 'PG&E Ramen 3 oz', 'DEFAULT PICK', 12151, 14, 'Case', 126, 'Dry'],
      ['Mobile Produce Truck', 'F2FCarrots', 'F2F Carrots', 'DEFAULT PICK', 12211, 220, 'Pounds', 220, 'Refirgerated']
    ].map(function (r, i) { return { Id: i + 1, WarehouseName: r[0], ProductRef: r[1], ProductName: r[2], WarehouseLocationName: r[3], PalletRef: String(r[4]), Quantity: r[5], UnitOfMeasureName: r[6], Weight: r[7], ProductStorageName: r[8], ReceiptRef: '26120' + (10 + i) }; }) }));
    if (/MobilePantry\/GetIndexData_AgencyActive/.test(url)) return reply(JSON.stringify({ Data: [
      ['SBBGarb', 'SBB-Garberville'], ['SBBArc', 'SBB-Arcata Site'], ['HBDArc', 'HBD-Arcata Site'], ['CSFPArc', 'CSFP-Arcata Site'],
      ['SBBEka', 'SBB-Eureka'], ['HBDEka', 'HBD-Eureka'], ['CSFPEka', 'CSFP-Eureka'], ['SBBMcK', 'SBB-McKinleyville'], ['HBDMcK', 'HBD-McKinleyville'],
      ['CSFPMcK', 'CSFP-McKinleyville'], ['CSFPLodge', 'CSFP-The Lodge'], ['SBBHoopa', 'SBB-Hoopa'],
      ['MPP-BLLK', 'MPP Blue Lake'], ['MPP-HUPA', 'MPP Hupa'], ['MPP-ORCK', 'MPP Orick'], ['MPP-WC', 'MPP Willow Creek']
    ].map(function (r, i) { return { Id: 900 + i, ReferenceCode: r[0], Name: r[1] }; }) }));
    if (/Order\/GetIndexData_OpenOrders/.test(url)) return reply(JSON.stringify({ Data: [
      { Id: 501, AgencyRef: 'UPA19', AgencyName: 'St. Vincent de Paul', AgencyDisp: '(UPA19) St. Vincent de Paul', ReferenceCode: 'OPU-12301', SystemOrderStatusName: 'Released', PickupDeliveryDate: '/Date(' + (now + 864e5) + ')/', TotalWeight: 1840, TotalCaseCount: 62, PickupWarehouse: '14th Street - Main' },
      { Id: 502, AgencyRef: 'PA14', AgencyName: 'Jefferson', AgencyDisp: '(PA14) Jefferson', ReferenceCode: 'OPU-12305', SystemOrderStatusName: 'Entered', PickupDeliveryDate: '/Date(' + (now + 2 * 864e5) + ')/', TotalWeight: 620, TotalCaseCount: 20, PickupWarehouse: '14th Street - Main' }] }));
    if (/ReceiptDetail\/GetIndexData/.test(url) && !/PreReceipt/.test(url)) return reply(JSON.stringify({ Data: [
      { ProductRef: 'LDBread', ReceivedWeight: 120 }, { ProductRef: 'LDCakes', ReceivedWeight: 35 }, { ProductRef: 'LDDairy', ReceivedWeight: 48, Temperature: 38 },
      { ProductRef: 'LDEggs', ReceivedWeight: 12, Temperature: 37 }, { ProductRef: 'LDProduceFresh', ReceivedWeight: 210 }, { ProductRef: 'LDFrozenMisc', ReceivedWeight: 30, Temperature: 5 }] }));
    if (/Receipt\/GetIndexData_(Active|Inactive)/.test(url) && !/PreReceipt/.test(url)) return reply(JSON.stringify({ Data: /Inactive/.test(url) ? [] : [
      { Id: 801, ReferenceCode: 'FOODRESC-rte3-don12-1', ContributorDisp: '(D04269) Costco EUR', ExpectedDate: '/Date(' + now + ')/' },
      { Id: 802, ReferenceCode: 'AGPCKUP-0412', ContributorDisp: '(D04270) Safeway Eureka', AgencyDisp: '(UPA19) St. Vincent de Paul', ExpectedDate: '/Date(' + (now - 864e5) + ')/' }] }));
    if (/FoodDonor\/GetIndexData_Active/.test(url)) return reply(JSON.stringify({ Data: [
      { Id: 11, ReferenceCode: 'SampleFarm', Name: 'Sample Family Farm' }, { Id: 12, ReferenceCode: 'SampleStore', Name: 'Sample Grocery Store' }] }));
    if (/FoodDonor\/\d+\/PreReceipt\/Add/.test(url)) return reply('<form method="post" action="/primarius/FoodDonor/11/PreReceipt/Add"><input name="ContributorId" value="11"></form>');
    if (/Vendor\/GetIndexData_Active/.test(url)) return reply(JSON.stringify({ Data: [
      { Id: 1, ReferenceCode: 'Costco', Name: 'Costco Wholesale' }, { Id: 2, ReferenceCode: 'CFL', Name: 'CalFood Logistics' },
      { Id: 3, ReferenceCode: 'REFB', Name: 'Redwood Empire Food Bank' }, { Id: 4, ReferenceCode: 'Star', Name: 'StarFoods' }] }));
    if (/PreReceipt\/GetIndexData_Active/.test(url)) return reply(JSON.stringify({ Data: [{ Id: 1, ContributorId: 4, ContributorDisp: '(Star) StarFoods', ReferenceCode: '2612031', SourceReferenceNo: '', ExpectedDate: '/Date(' + now + ')/' }] }));
    if (/DynamicLookup/.test(url)) return reply(JSON.stringify([
      { Value: 1, Display: '(F2FBeets) - F2F Beets' }, { Value: 2, Display: '(CFProdBeets) - CalFood Prod Beets' },
      { Value: 3, Display: '(PGERamen3) - PG&E Ramen 3 oz' }, { Value: 4, Display: '(GrnBeans) - Green Beans Canned' },
      { Value: 5, Display: '(Rice25) - Rice 25 lb' }, { Value: 6, Display: '(CornCan) - Corn Canned' }]));
    if (/Product\/GetIndexData_Active/.test(url)) return reply(JSON.stringify({ Data: [
      { Id: 1, ProductCategoryName: 'F2F' }, { Id: 2, ProductCategoryName: 'CF' }, { Id: 3, ProductCategoryName: 'PGE' },
      { Id: 91, ReferenceCode: 'F2FEggs', Name: 'F2F Eggs 15 dz', UnitOfMeasureName: 'Case', ProductCategoryName: 'F2F' }, { Id: 92, ReferenceCode: 'F2FCarrots', ProductCategoryName: 'F2F' }, { Id: 93, ReferenceCode: 'CFProdBeets', ProductCategoryName: 'CF' }, { Id: 94, ReferenceCode: 'PGERamen3', ProductCategoryName: 'PGE' }, { Id: 95, ReferenceCode: 'USDAChicken', ProductCategoryName: 'USDA' }, { Id: 96, ReferenceCode: 'LDEggs', ProductCategoryName: 'LD' }, { Id: 97, ReferenceCode: 'CNPBread20', ProductCategoryName: 'CNP' },
      { Id: 4, ProductCategoryName: 'Purch', 'UnitOfMeasureId::UnitOfMeasure.Name': 'Case', UnitWeight: 15, PackagingComment: '15/1 lb' }, { Id: 5, ProductCategoryName: 'Purch' }, { Id: 1649, ReferenceCode: 'LDBread' }, { Id: 1650, ReferenceCode: 'LDCakes' }, { Id: 1660, ReferenceCode: 'LDNonPerish' }, { Id: 1655, ReferenceCode: 'LDGleaned' }, { Id: 95, ReferenceCode: 'F2FPotatoes' }, { Id: 96, ReferenceCode: 'F2FApples' }, { Id: 6, ProductCategoryName: 'Purch' }] }));
    if (/Product\/\d+\/Edit/.test(url)) return reply('<input id="UnitWeight" value="1">');
    if (/Vendor\/\d+\/PreReceipt\/Add/.test(url)) return reply('<form method="post" action="/primarius/Vendor/1/PreReceipt/Add"><input name="ContributorId" value="1"></form>');
    if (/FoodRescueStopIndex/.test(url)) return reply('<table>' + ['Safeway Eureka', 'Costco', 'Murphy\'s Market', 'Wal-Mart', 'Target', 'North Coast Co-op', 'Eureka Natural Foods', 'St. Joseph Hospital'].map(function (n, i) {
      return '<tr><td>' + n + '</td><td><a href="/primarius/FoodRescue/3/FoodRescueAdd?routedetailid=' + (11 + i) + '">Enter</a></td></tr>'; }).join('') + '</table>');
    if (/FoodRescueAdd\?routedetailid=4[78]/.test(url)) return reply('<form method="post" action="/primarius/FoodRescue/5/FoodRescueOrderAdd?routedetailid=47"><table><tr><th>Product</th><th>Limit</th><th>Qty</th></tr>' +
      [['LDBread', 120], ['LDProduceFresh', 300], ['LDNonPerish', 85], ['LDDairy', 40]].map(function (r, i) {
        return '<tr><td>' + r[0] + '<input type="hidden" name="Items[' + i + '].ProductId" value="' + i + '"></td><td>' + r[1] + '</td><td><input name="Items[' + i + '].OrderedQuantity" value=""></td></tr>'; }).join('') +
      '</table><input type="submit" name="btnSave" value="Save"></form>', location.origin + '/primarius/FoodRescue/5/FoodRescueOrderAdd?routedetailid=47');
    if (/FoodRescueAdd/.test(url)) return reply('<form method="post" action="/primarius/FoodRescue/3/FoodRescueAdd?routedetailid=11"><table>' +
      ['LDBread', 'LDCakes', 'LDNonPerish', 'LDProduceFresh', 'LDDairy', 'LDMeat'].map(function (r, i) {
        return '<tr><td>' + r + '<input type="hidden" name="Items[' + i + '].ProductId" value="' + i + '"></td><td><input name="Items[' + i + '].RequestedQuantity" value=""></td></tr>'; }).join('') +
      '</table><input type="submit" name="btnSave" value="Save"></form>');
    if (/PreReceiptDetail\/Add/.test(url)) return reply('<form method="post"><input name="ProductId"></form>');
    if (/PreReceiptDetail\/GetIndexData/.test(url)) return reply(JSON.stringify({ Data: new Array(state.lines.length).fill({}) }));
    return reply('{}');
  }

  // Safety guard: refuse any request that looks like confirming or receiving.
  var BLOCK = /confirm|receive|convert|approve|post(ing)?\b|markas/i;
  function guard(url) {
    var path = String(url).split('?')[0];
    if (BLOCK.test(path)) throw new Error('Blocked: the helper never confirms or receives anything.');
  }

  // ---------- small helpers ----------
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in (attrs || {})) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function getHtml(url) {
    guard(url);
    return fetch(url, { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } })
      .then(function (r) { if (!r.ok) throw new Error('P2 said ' + r.status + ' for ' + url.split('?')[0]); return r.text(); });
  }
  function getJson(url) { return getHtml(url).then(function (t) { return JSON.parse(t); }); }
  function parse(html) { return new DOMParser().parseFromString(html, 'text/html'); }
  function rowsOf(j) {
    if (Array.isArray(j)) return (j[0] && j[0].Rows) ? j[0].Rows : j;
    return j.Rows || j.rows || j.data || j.Data || [];
  }
  // Collect a parsed form's fields the way a browser would submit them.
  function formFields(form) {
    var out = [];
    Array.prototype.forEach.call(form.elements, function (e) {
      if (!e.name || e.disabled) return;
      if (e.type === 'submit' || e.type === 'button' || e.type === 'reset' || e.type === 'file') return;
      if ((e.type === 'checkbox' || e.type === 'radio') && !e.checked) return;
      if (e.tagName === 'SELECT') {
        var o = e.options[e.selectedIndex]; out.push([e.name, o ? o.value : '']); return;
      }
      out.push([e.name, e.value]);
    });
    return out;
  }
  function setField(list, name, value) {
    var found = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i][0] === name) {
        // Checkbox pairs: keep the hidden "false" companion, only replace the first.
        if (!found) { list[i][1] = String(value); found = true; }
      }
    }
    if (!found) list.push([name, String(value)]);
  }
  function postForm(action, fields) {
    guard(action);
    var body = new URLSearchParams();
    fields.forEach(function (f) { body.append(f[0], f[1]); });
    return fetch(action, {
      method: 'POST', credentials: 'same-origin', body: body,
      headers: { 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }
    }).then(function (r) { return r.text().then(function (t) { return { ok: r.ok, status: r.status, url: r.url, text: t }; }); });
  }
  function p2Date(iso) { // 2026-12-22 -> 12/22/2026 8:00:00 AM
    var p = iso.split('-'); return p[1] + '/' + p[2] + '/' + p[0] + ' 8:00:00 AM';
  }
  function today() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function packText(ln, pre) {
    if (!ln.perCase && !ln.oz) return '';
    return pre + (ln.perCase || '?') + ' per case' + (ln.oz ? ' × ' + ln.oz + ' oz' : '');
  }
  function money(n) { return '$' + (Math.round(n * 100) / 100).toFixed(2); }
  function round5(n) { return Math.round(n * 100000) / 100000; }

  // ---------- data from P2 ----------
  var vendors = [], donors = [], products = [], sampleId = null;
  var LIST_Q = '?filterscount=0&groupscount=0&sortorder=asc&pagenum=0&pagesize=5000&recordstartindex=0&recordendindex=5000';
  function toPeople(j) {
    return rowsOf(j).map(function (v) {
      var ref = v.ReferenceCode || v.Ref || '', name = v.Name || v.ContributorName || '';
      return { id: v.Id, label: '(' + ref + ') ' + name };
    }).filter(function (v) { return v.id; });
  }
  // Loads every active vendor (purchases) and product donor (donations) from P2 when the helper opens.
  function loadVendors() {
    return Promise.all([
      getJson(BASE + '/Vendor/GetIndexData_Active' + LIST_Q).then(function (j) { vendors = toPeople(j); }),
      getJson(BASE + '/FoodDonor/GetIndexData_Active' + LIST_Q).then(function (j) { donors = toPeople(j); }).catch(function () { donors = []; })
    ]);
  }
  function findAnyPreReceiptId() {
    return getJson(BASE + '/PreReceipt/GetIndexData_Active?pagenum=0&pagesize=1').then(function (j) {
      var r = rowsOf(j)[0];
      if (!r || !r.Id) throw new Error('Could not find any pre-receipt to load the product list from.');
      sampleId = r.Id;
    });
  }
  function loadProducts() {
    return findAnyPreReceiptId().then(function () {
      return getJson(BASE + '/PreReceipt/' + sampleId + '/PreReceiptDetail/DynamicLookup?vmPropertyName=ProductId');
    }).then(function (j) {
      products = j.filter(function (p) { return p.Value; }).map(function (p) { return { id: p.Value, label: p.Display, cat: '' }; });
      return loadProductCats().catch(function () { /* funding filter just stays hidden */ });
    });
  }
  // Funding = the product's Product Category (e.g. PGE, F2F, CalFood). Used to shorten the product list.
  function loadProductCats() {
    return getJson(BASE + '/Product/GetIndexData_Active?filterscount=0&groupscount=0&sortorder=asc&pagenum=0&pagesize=5000&recordstartindex=0&recordendindex=5000')
      .then(function (j) {
        var byId = {};
        rowsOf(j).forEach(function (r) { if (r.Id) byId[r.Id] = r; });
        products.forEach(function (p) {
          var r = byId[p.id]; if (!r) return;
          // Funding = Product Category (CF, DHHS, PGE, F2F, USDA...).
          p.cat = String(r['ProductCategoryId::ProductCategory.Name'] || r.ProductCategoryName || '');
          var uom = r['UnitOfMeasureId::UnitOfMeasure.Name'] || '';
          p.uom = uom; p.pack = r.PackagingComment || '';
          if (uom) p.label += '  ·  ' + uom;
          if (r.UnitWeight != null && !isNaN(parseFloat(r.UnitWeight))) unitWeightCache[p.id] = parseFloat(r.UnitWeight);
        });
      });
  }
  function fundingList() {
    var seen = {};
    products.forEach(function (p) { if (p.cat) seen[p.cat] = 1; });
    return Object.keys(seen).sort();
  }
  var unitWeightCache = {};
  function unitWeight(productId) {
    if (unitWeightCache[productId] != null) return Promise.resolve(unitWeightCache[productId]);
    return getHtml(BASE + '/Product/' + productId + '/Edit/').then(function (h) {
      var d = parse(h), f = d.getElementById('UnitWeight') || d.querySelector('[name="UnitWeight"]');
      var w = f ? parseFloat(f.value) : NaN;
      unitWeightCache[productId] = isNaN(w) ? 0 : w;
      return unitWeightCache[productId];
    });
  }

  // ---------- voice ----------
  var SR = DEMO ? null : (window.SpeechRecognition || window.webkitSpeechRecognition);
  function toast(t) {
    var d = el('div', { text: t });
    d.setAttribute('style', 'position:fixed;left:12px;right:12px;bottom:16px;z-index:2147483001;background:#222;color:#fff;padding:12px 14px;border-radius:10px;font:16px system-ui,sans-serif;text-align:center');
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4000);
  }
  function micFor(input, onText) {
    if (!SR) return null;
    return el('button', { type: 'button', 'class': 'p2h-mic', title: 'Speak', text: '🎤', onclick: function () {
      var r = new SR(); r.lang = 'en-US'; r.interimResults = false; r.maxAlternatives = 1;
      var b = this; b.classList.add('on');
      r.onresult = function (e) { var t = e.results[0][0].transcript; if (onText) onText(t); else { input.value = t; input.dispatchEvent(new Event('input')); } };
      r.onend = function () { b.classList.remove('on'); };
      r.onerror = function (e) { b.classList.remove('on'); toast(e && e.error === 'no-speech' ? 'I didn\u2019t hear anything. Try again.' : 'The mic isn\u2019t working here. Use the mic on your keyboard instead.'); };
      try { r.start(); } catch (err) { b.classList.remove('on'); toast('The mic isn\u2019t working here. Use the mic on your keyboard instead.'); }
    } });
  }
  // "12 cases at 18.50" / "twelve at eighteen fifty" (digits only are reliable)
  function parseSpokenLine(t) {
    var nums = (t.match(/\d+(\.\d+)?/g) || []).map(Number);
    var words = t.replace(/\d+(\.\d+)?/g, ' ').replace(/\b(cases?|each|eaches|at|for|dollars?|cents?|of|and|units?|bags?|boxes?)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    return { words: words, qty: nums[0], cost: nums[1] };
  }

  // ---------- picker (searchable list) ----------
  function picker(placeholder, getItems, onPick, full) { // full: list everything on click, and every match
    var wrap = el('div', { 'class': 'p2h-pick' });
    var input = el('input', { type: 'search', placeholder: placeholder, autocomplete: 'off' });
    var list = el('div', { 'class': 'p2h-list' });
    var chosen = null;
    function show() {
      var q = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      list.innerHTML = '';
      if (!q.length && !full) return;
      var hits = matches();
      if (!hits.length) { list.appendChild(el('div', { 'class': 'p2h-note', style: 'padding:8px 2px', text: 'No match. Try fewer letters.' })); return; }
      list.appendChild(el('div', { 'class': 'p2h-note', style: 'padding:6px 2px', text: full ? hits.length + ' match. Tap one:' : 'Tap one to pick it:' }));
      var box = full ? el('div', { style: 'max-height:300px;overflow:auto;border:1px solid #b9c4b5;border-radius:8px' }) : list;
      if (full) list.appendChild(box);
      hits.slice(0, full ? hits.length : 8).forEach(function (it) {
        box.appendChild(el('div', { 'class': 'p2h-opt', text: it.label, onclick: function () { pick(it); } }));
      });
    }
    function matches() {
      var q = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      return getItems().filter(function (it) {
        var l = it.label.toLowerCase(); return q.every(function (w) { return l.indexOf(w) >= 0; });
      });
    }
    function pick(it) { chosen = it; input.value = it.label; list.innerHTML = ''; input.classList.remove('p2h-need'); onPick(it); }
    input.addEventListener('input', function () { chosen = null; onPick(null); show(); });
    // Clicking back into a filled box selects the old name, so typing replaces it.
    if (full) input.addEventListener('focus', function () { if (chosen) input.select(); else show(); });
    var row = el('div', { 'class': 'p2h-row' }, [input, micFor(input)]);
    wrap.appendChild(row); wrap.appendChild(list);
    // If only one thing matches what they typed or said, pick it for them.
    input.addEventListener('change', function () { if (!chosen && input.value) { var h = matches(); if (h.length === 1) pick(h[0]); } });
    wrap.get = function () { return chosen; };
    wrap.nudge = function () {
      if (!chosen && input.value) { var h = matches(); if (h.length === 1) { pick(h[0]); return true; } }
      input.classList.add('p2h-need');
      wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
      show(); if (!input.value) input.focus();
      return false;
    };
    wrap.set = function (text) { input.value = text; input.dispatchEvent(new Event('input')); };
    return wrap;
  }

  // ---------- UI ----------
  var css = '#p2h-root{position:fixed;inset:0;z-index:2147483000;background:#f4f6f2;overflow:auto;font:17px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1d2b1d;-webkit-text-size-adjust:100%}' +
    '#p2h-root *{box-sizing:border-box}' +
    '.p2h-wrap{max-width:560px;margin:0 auto;padding:0 14px 120px}' +
    '.p2h-logo{background:#fff;border-bottom:1px solid #dfe6dc;margin:0 -14px 10px;padding:10px 14px;text-align:center}.p2h-logo img{max-width:100%;height:auto;max-height:70px}' +
    '.p2h-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}' +
    '.p2h-top h1{font-size:21px;margin:0;color:#3f7d1c}' +
    '.p2h-card{background:#fff;border-radius:12px;padding:12px;margin:10px 0;box-shadow:0 1px 3px rgba(0,0,0,.12)}' +
    '.p2h-card h2{font-size:17px;margin:0 0 8px}' +
    '#p2h-root label{display:block;font-weight:600;margin:10px 0 4px}' +
    '#p2h-root input,#p2h-root textarea{width:100%;font-size:17px;padding:10px;border:1px solid #b9c4b5;border-radius:8px;background:#fff;color:#111}' +
    '.p2h-row{display:flex;gap:6px;align-items:center}' +
    '.p2h-row input{flex:1}' +
    '.p2h-mic{font-size:20px;border:1px solid #b9c4b5;background:#fff;border-radius:8px;padding:8px 10px}' +
    '.p2h-mic.on{background:#ffe2e2;border-color:#d33}' +
    '#p2h-root input.p2h-need{border:3px solid #d33}' +
    '#p2h-root select.p2h-sel{width:100%;font-size:17px;padding:10px;border:1px solid #b9c4b5;border-radius:8px;background:#fff;color:#111}' +
    '.p2h-list{border-radius:8px;overflow:hidden}' +
    '.p2h-opt{padding:11px 10px;border-bottom:1px solid #e3e8e0;background:#fbfdfa}' +
    '.p2h-opt:active{background:#e3f1d8}' +
    '.p2h-btn{display:block;width:100%;font-size:18px;font-weight:600;padding:14px;border-radius:10px;border:0;margin:10px 0;background:#5a9e2f;color:#fff}' +
    '.p2h-btn.alt{background:#fff;color:#3f7d1c;border:2px solid #5a9e2f}' +
    '.p2h-btn.small{display:inline-block;width:auto;padding:8px 12px;font-size:15px;margin:0}' +
    '.p2h-btn:disabled{opacity:.5}' +
    '.p2h-x{background:none;border:0;font-size:26px;color:#555}' +
    '.p2h-line{border-top:1px solid #e3e8e0;padding:8px 0;display:flex;justify-content:space-between;gap:8px}' +
    '.p2h-two{display:flex;gap:8px}.p2h-two>div{flex:1}' +
    '.p2h-note{font-size:14px;color:#55624f}' +
    '.p2h-warn{background:#fff4d6;border-left:4px solid #e0a800;padding:8px 10px;border-radius:6px;margin:8px 0;font-size:15px}' +
    '.p2h-err{background:#ffe2e2;border-left:4px solid #d33;padding:8px 10px;border-radius:6px;margin:8px 0;font-size:15px}' +
    '.p2h-ok{background:#e3f1d8;border-left:4px solid #5a9e2f;padding:8px 10px;border-radius:6px;margin:8px 0}' +
    '.p2h-log div{font-size:15px;padding:2px 0}';
  document.head.appendChild(el('style', { id: 'p2h-style', text: css }));

  var root = el('div', { id: 'p2h-root' });
  if (LAUNCHER) root.style.display = 'none';
  var wrap = el('div', { 'class': 'p2h-wrap' });
  root.appendChild(wrap);
  document.body.appendChild(root);

  // Logo: each site/phone adds its own. Saved on this device only (no logo is in the public code).
  var P2H_VERSION = '2.1';
  var LOGO_KEY = 'p2h_logo';
  function getLogo() { try { return localStorage.getItem(LOGO_KEY) || ''; } catch (e) { return ''; } }
  function saveLogoFrom(src) {
    var img = new Image();
    img.onload = function () {
      var w = Math.min(640, img.width), h = Math.round(img.height * w / img.width);
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
      try { localStorage.setItem(LOGO_KEY, c.toDataURL('image/jpeg', 0.88)); toast('Logo saved on this device.'); }
      catch (e) { toast('Could not save the logo here.'); }
      screenHome();
    };
    img.onerror = function () { toast('That isn’t a picture. Copy the logo again and paste.'); };
    img.src = src;
  }
  function readFileLogo(file) {
    var rd = new FileReader();
    rd.onload = function () { saveLogoFrom(rd.result); };
    rd.readAsDataURL(file);
  }
  // Logo screen: paste the copied logo (from the setup page), or pick a picture file.
  function pickLogo() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Your logo'));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'On the setup page, tap Copy logo. Then press and hold the box below and tap Paste.' }));
    var box = el('textarea', { placeholder: 'Paste the logo here', style: 'width:100%;height:90px;font-size:16px;box-sizing:border-box;border:2px dashed #5a9e32;border-radius:10px;padding:10px' });
    function tryText() {
      var v = (box.value || '').trim();
      if (/^data:image\//.test(v)) saveLogoFrom(v);
      else if (v) toast('That isn’t the logo. Tap Copy logo on the setup page, then paste.');
    }
    box.addEventListener('paste', function (e) {
      var items = (e.clipboardData && e.clipboardData.files) || [];
      if (items.length && /^image\//.test(items[0].type)) { e.preventDefault(); readFileLogo(items[0]); return; }
      setTimeout(tryText, 50);
    });
    wrap.appendChild(box);
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Save logo', onclick: tryText }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn alt', text: 'Or pick a picture file', onclick: function () {
      var f = el('input', { type: 'file', accept: 'image/*' });
      f.addEventListener('change', function () { if (f.files && f.files[0]) readFileLogo(f.files[0]); });
      f.click();
    } }));
    if (getLogo()) wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: 'Remove logo', onclick: function () {
      try { localStorage.removeItem(LOGO_KEY); } catch (e) {} screenHome(); } }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenHome }));
  }
  function header(title) {
    if (DEMO) title = title + ' (preview)';
    var demoNote = DEMO ? el('div', { 'class': 'p2h-warn', text: 'PREVIEW ONLY. Nothing here is saved to P2. To make a real pre-receipt, open P2 and tap the green P2 Helper button.' }) : null;
    var logo = getLogo();
    var frag = el('div', {}, [logo ? el('div', { 'class': 'p2h-logo' }, [el('img', { src: logo, alt: 'Logo' })]) : null]);
    frag.appendChild(el('div', { 'class': 'p2h-top' }, [
      el('h1', { text: title }),
      el('button', { 'class': 'p2h-x', title: 'Close helper', text: '✕', onclick: function () { if (DEMO) { screenHome(); return; } root.style.display = 'none'; if (launcher) launcher.style.display = 'block'; } })
    ]));
    if (demoNote) frag.appendChild(demoNote);
    return frag;
  }

  // ---------- state ----------
  var state = { kind: 'Purchased', vendor: null, date: today(), orderNo: '', comment: '', funding: '', lines: [] };

  function screenLoading() {
    wrap.innerHTML = '';
    wrap.appendChild(header('P2 Helper (beta)'));
    wrap.appendChild(el('div', { 'class': 'p2h-card', text: 'Loading vendors and products from P2…' }));
    Promise.all([loadVendors(), loadProducts()]).then(screenHome).catch(function (e) {
      wrap.appendChild(el('div', { 'class': 'p2h-err', text: 'Could not load from P2: ' + e.message + '. Are you logged in?' }));
    });
  }

  function screenHome() {
    wrap.innerHTML = '';
    wrap.appendChild(header('P2 Helper (beta)'));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'This helper never confirms anything. You check and finish in P2.' }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'New pre-receipt', onclick: screenForm }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Orders / Usages', onclick: function () { orderDate = null; screenOrderWhen(); } }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Store receiving', onclick: screenStoreChoice }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Food boxes', onclick: function () { toast('Opening Food Boxes. Tap “Add New Food Box”.'); go(BASE + '/FoodBoxOrder/Index'); } }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Ask a question', onclick: screenLookup }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: getLogo() ? 'Change logo' : 'Add your logo', onclick: pickLogo }));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Version ' + P2H_VERSION + ' (beta)' }));
  }

  // ---------- Orders: pick the program, then open the right P2 screen ----------
  // Only opens P2 pages. Never confirms anything.
  var PROGRAMS = [
    { key: 'mpp', name: 'Mobile pantry (MPP)', sub: 'Pick from: Mobile Pantry Truck', sites: 'mpp',
      tips: ['Always pick from the Mobile Pantry Truck warehouse.'] },
    { key: 'senior', name: 'Senior programs', sub: 'Pick from: Senior Programs', sites: 'senior',
      tips: ['Always pick from the Senior Programs warehouse.'] },
    { key: 'pantry', name: 'Pantry Network', sub: 'Regular order, 14th Street',
      url: BASE + '/Order/',
      tips: ['Add a new order for the agency.', 'Pick from 14th Street.'] },
    { key: 'npn', name: 'Nonprofit Network', sub: 'Shoppers: LD bread, non-perishables, F2F', npn: true },
    { key: 'cnp', name: 'Child Nutrition (CNP)', sub: 'Backpack and summer. Pick from: CNP',
      url: BASE + '/Order/',
      tips: ['Backpack and summer are done the same way.', 'Always pick from the CNP warehouse at 14th Street.'] },
    { key: 'other', name: 'Others', sub: 'Every other agency', others: true }
  ];
  var SENIOR = PROGRAMS.filter(function (p) { return p.key === 'senior'; })[0];
  var OROWHEAT_URL = BASE + '/RetailPickupMobile/PickupRouteIndex/';
  // Store receiving first asks: our own Food Rescue stores, or Orowheat.
  function screenStoreChoice() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Store receiving'));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Which pickup is this?' }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', onclick: function () { screenProgram(STORES); } }, [
      el('div', { text: 'Food rescue' }),
      el('div', { style: 'font-size:14px;font-weight:400;opacity:.85', text: 'Our store pickups, by day route' })
    ]));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', onclick: function () { oro = { date: null, bread: '', cakes: '' }; screenOroWhen(); } }, [
      el('div', { text: 'Orowheat (Bimbo) bread' }),
      el('div', { style: 'font-size:14px;font-weight:400;opacity:.85', text: 'Bread and cakes & pastries, into 14th Street stock' })
    ]));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Nothing gets confirmed here. You check and finish in P2.' }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenHome }));
  }
  var STORES = { key: 'stores', name: 'Store receiving', route: true,
    tips: ['Pick the route for the day of the pickup.', 'Enter each store stop. Leave it for a person to check.'] };
  var ROUTES = [['Monday', 1], ['Tuesday', 2], ['Wednesday', 3], ['Thursday', 4], ['Friday', 5]];

  // First question for every order: today, or an earlier (backdated) date?
  var orderDate = null;
  function orderDateNote() {
    return orderDate && orderDate !== today() ? el('div', { 'class': 'p2h-warn', text: 'Backdated order: use ' + niceDate(orderDate) + ' as the pickup date in P2.' }) : null;
  }
  function niceDate(iso) { var p = iso.split('-'); return p[1] + '/' + p[2] + '/' + p[0]; }
  function screenOrderWhen() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Orders / Usages'));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Is this order for today, or does it need to be backdated?' }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Today', onclick: function () { orderDate = today(); screenOrders(); } }));
    var card = el('div', { 'class': 'p2h-card' });
    var d = el('input', { type: 'date', max: today() });
    card.appendChild(el('label', { text: 'Backdate to' }));
    card.appendChild(d);
    card.appendChild(el('button', { 'class': 'p2h-btn alt', text: 'Use this date', onclick: function () {
      if (!d.value) { toast('Pick the date first.'); return; }
      orderDate = d.value; screenOrders();
    } }));
    wrap.appendChild(card);
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenHome }));
  }

  function screenOrders() {
    if (!orderDate) { screenOrderWhen(); return; }
    wrap.innerHTML = '';
    wrap.appendChild(header('Orders / Usages'));
    wrap.appendChild(el('div', { 'class': 'p2h-note', text: 'Pickup date: ' + niceDate(orderDate) + (orderDate === today() ? ' (today)' : ' (backdated)') }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: 'Change date', onclick: screenOrderWhen }));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Which program is this for?' }));
    PROGRAMS.forEach(function (p) {
      var b = el('button', { 'class': 'p2h-btn alt', onclick: function () { openProgram(p); } }, [
        el('div', { text: p.name }),
        el('div', { style: 'font-size:14px;font-weight:400;opacity:.75', text: p.sub })
      ]);
      wrap.appendChild(b);
    });
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenHome }));
  }

  // Find a link in P2's own menu by its words (used when we don't know the page address).
  function findMenuLink(re) {
    var links = document.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      if (a.closest && a.closest('#p2h-root')) continue;
      if (re.test(a.textContent || '') && !/^javascript:|#$/.test(a.getAttribute('href'))) return a.href;
    }
    return null;
  }

  var P2_SITE = 'https://foodforpeople.primarius.app';
  function go(url) {
    if (DEMO) { window.open(P2_SITE + url, '_blank'); return; }
    location.href = url;
  }

  // Tap a program: open its P2 page right away (store pickups ask the day first).
  function openProgram(p) {
    if (p.route) { screenProgram(p); return; }
    if (p.sites) { screenSites(p); return; }
    if (p.npn) { screenNpnAgency(); return; }
    if (p.others) { screenOtherAgency(); return; }
    var url = p.url || (DEMO ? null : findMenuLink(p.menu));
    if (url && orderDate && orderDate !== today()) { screenProgram(p); return; } // show the backdate reminder first
    if (url) go(url);
    else toast('In P2, tap Internal Programs, then Mobile Pantry.');
  }

  // MPP and Senior both live in Internal Programs > Mobile Pantry.
  // MPP sites have refs starting "MPP"; senior sites are all the others.
  function screenSites(p) {
    wrap.innerHTML = '';
    wrap.appendChild(header(p.name));
    var card = el('div', { 'class': 'p2h-card' });
    p.tips.forEach(function (t) { card.appendChild(el('p', { style: 'margin:6px 0', text: '• ' + t })); });
    wrap.appendChild(card);
    wrap.appendChild(orderDateNote() || el('span'));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: p.sites === 'senior' ? 'Which location?' : 'Which site?' }));
    var box = el('div', {}, [el('p', { 'class': 'p2h-note', text: 'Loading sites…' })]);
    wrap.appendChild(box);
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Nothing gets confirmed here. You check and finish in P2.' }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenOrders }));
    getJson(BASE + '/MobilePantry/GetIndexData_AgencyActive' + LIST_Q).then(function (j) {
      var rows = (j && j.Data) || j || [];
      rows = rows.filter(function (r) {
        var isMpp = /^MPP/i.test(r.ReferenceCode || '');
        if (/template/i.test((r.ReferenceCode || '') + ' ' + (r.Name || ''))) return false;
        return p.sites === 'mpp' ? isMpp : !isMpp;
      }).sort(function (a, b) { return String(a.Name).localeCompare(String(b.Name)); });
      box.innerHTML = '';
      if (!rows.length) { box.appendChild(el('div', { 'class': 'p2h-warn', text: 'No sites found. Open Internal Programs → Mobile Pantry in P2.' })); return; }
      if (p.sites === 'senior') { showSeniorPlaces(box, rows); return; }
      rows.forEach(function (r) { box.appendChild(siteButton(r, r.Name, r.ReferenceCode)); });
    }).catch(function () {
      box.innerHTML = '';
      box.appendChild(el('div', { 'class': 'p2h-err', text: 'Could not load the sites. Are you logged in to P2?' }));
    });
  }

  function siteButton(r, title, sub) {
    return el('button', { 'class': 'p2h-btn alt', onclick: function () { go(BASE + '/MobilePantry/' + r.Id + '/InitOrder'); } }, [
      el('div', { text: title }),
      el('div', { style: 'font-size:14px;font-weight:400;opacity:.75', text: sub })
    ]);
  }
  // Senior sites: refs start with CSFP, SBB (Senior Brown Bag) or HBD (Homebound Delivery).
  // Group them by place (the name after the program), then pick the program.
  var SENIOR_KINDS = [[/^CSFP/i, 'CSFP'], [/^SBB/i, 'Senior Brown Bag'], [/^HBD/i, 'Homebound Delivery']];
  function seniorKind(r) {
    for (var i = 0; i < SENIOR_KINDS.length; i++) if (SENIOR_KINDS[i][0].test(r.ReferenceCode || '')) return i;
    return 9;
  }
  function seniorPlace(r) {
    return String(r.Name || r.ReferenceCode || '').replace(/^(CSFP|SBB|HBD)\s*-?\s*/i, '').replace(/\s+site$/i, '').trim() || r.Name;
  }
  function showSeniorPlaces(box, rows) {
    var places = {}, names = [];
    rows.forEach(function (r) {
      var k = seniorPlace(r);
      if (!places[k]) { places[k] = []; names.push(k); }
      places[k].push(r);
    });
    names.sort();
    box.innerHTML = '';
    names.forEach(function (n) {
      var list = places[n].sort(function (a, b) { return seniorKind(a) - seniorKind(b); });
      var kinds = list.map(function (r) { var k = seniorKind(r); return k < 9 ? SENIOR_KINDS[k][1] : r.ReferenceCode; });
      box.appendChild(el('button', { 'class': 'p2h-btn alt', onclick: function () { screenSeniorPlace(n, list); } }, [
        el('div', { text: n }),
        el('div', { style: 'font-size:14px;font-weight:400;opacity:.75', text: kinds.join(', ') })
      ]));
    });
  }
  function screenSeniorPlace(place, list) {
    wrap.innerHTML = '';
    wrap.appendChild(header('Senior: ' + place));
    wrap.appendChild(orderDateNote() || el('span'));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Do each program here one at a time.' }));
    list.forEach(function (r) {
      var k = seniorKind(r);
      wrap.appendChild(siteButton(r, k < 9 ? SENIOR_KINDS[k][1] : r.Name, r.ReferenceCode));
    });
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Always pick from the Senior Programs warehouse. Nothing gets confirmed here.' }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: function () { screenSites(SENIOR); } }));
  }

  function screenProgram(p) {
    wrap.innerHTML = '';
    wrap.appendChild(header(p.name));
    var card = el('div', { 'class': 'p2h-card' });
    p.tips.forEach(function (t) { card.appendChild(el('p', { style: 'margin:6px 0', text: '• ' + t })); });
    wrap.appendChild(card);
    if (!p.route && orderDateNote()) wrap.appendChild(orderDateNote());
    if (p.route) {
      var dow = new Date().getDay(); // 1 = Monday
      wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Which day’s route?' }));
      ROUTES.forEach(function (r) {
        wrap.appendChild(el('button', { 'class': 'p2h-btn' + (r[1] === dow ? '' : ' alt'), text: r[0] + ' route',
          onclick: function () { screenStoreEntry(r[0], r[1]); } }));
      });
      wrap.appendChild(el('button', { 'class': 'p2h-btn', style: 'background:#2f6f9e', text: 'Distribute to Lobby & Choice Pantry', onclick: screenDistribute }));
    } else {
      wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Open in P2', onclick: function () {
        var url = p.url || findMenuLink(p.menu);
        if (url) go(url);
        else toast('I could not find it. In the P2 menu, tap Internal Programs, then Mobile Pantry.');
      } }));
    }
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Nothing gets confirmed here. You check and finish in P2.' }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: p.route ? screenStoreChoice : screenOrders }));
  }


  // ---------- Nonprofit Network (NPN) orders ----------
  // Shoppers pick from locally donated (LD) items and F2F produce at 14th Street.
  // Makes an UNCONFIRMED order with line items. Never releases, picks or confirms.
  var NPN_MAIN = [['LDBread', 'Bread & baked goods'], ['LDCakes', 'Cakes & pastries'], ['LDNonPerish', 'Non-perishables'], ['LDGleaned', 'Gleaned produce']];
  var npn = null;
  function isNpnAgency(a) {
    var ref = String(a.ReferenceCode || ''), name = String(a.Name || '');
    if (/^NPN$/i.test(ref) || /template/i.test(ref + ' ' + name)) return false;
    return /^NPN/i.test(ref) || /\(NPN\)|\bNPN\b/i.test(name);
  }
  function screenNpnAgency() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Nonprofit Network'));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Which nonprofit is shopping?' }));
    var box = el('div', {}, [el('p', { 'class': 'p2h-note', text: 'Loading nonprofits…' })]);
    wrap.appendChild(box);
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenOrders }));
    getJson(BASE + '/Agency/GetIndexData_Active' + LIST_Q).then(function (j) {
      var rows = rowsOf(j).filter(isNpnAgency).sort(function (a, b) { return String(a.Name).localeCompare(String(b.Name)); });
      box.innerHTML = '';
      if (!rows.length) { box.appendChild(el('div', { 'class': 'p2h-warn', text: 'No Nonprofit Network agencies found.' })); return; }
      rows.forEach(function (a) {
        box.appendChild(el('button', { 'class': 'p2h-btn alt', onclick: function () {
          npn = { agency: a, date: orderDate || today(), comment: '', lines: {}, extra: [] };
          screenNpnOrder();
        } }, [el('div', { text: a.Name }), el('div', { style: 'font-size:14px;font-weight:400;opacity:.75', text: a.ReferenceCode })]));
      });
    }).catch(function () {
      box.innerHTML = '';
      box.appendChild(el('div', { 'class': 'p2h-err', text: 'Could not load the nonprofits. Are you logged in to P2?' }));
    });
  }

  // Products and what is on hand at 14th Street, loaded once per order screen.
  function loadNpnStock() {
    return Promise.all([
      getJson(BASE + '/Product/GetIndexData_Active' + LIST_Q),
      getJson(BASE + '/Inventory/GetIndexData_Active' + LIST_Q)
    ]).then(function (res) {
      var idByRef = {};
      rowsOf(res[0]).forEach(function (r) { if (r.ReferenceCode) idByRef[String(r.ReferenceCode).toLowerCase()] = r.Id; });
      var stock = {}, list = [];
      rowsOf(res[1]).forEach(function (r) {
        if (!/^14th/i.test(r.WarehouseName || '') || !(r.Quantity > 0)) return;
        var k = String(r.ProductRef || '');
        if (!stock[k]) { stock[k] = { ref: k, name: r.ProductName || k, qty: 0, uom: r.UnitOfMeasureName || '', id: idByRef[k.toLowerCase()] }; list.push(stock[k]); }
        stock[k].qty += Number(r.Quantity) || 0;
      });
      list.sort(function (a, b) { return a.name.localeCompare(b.name); });
      return { idByRef: idByRef, list: list };
    });
  }

  function qtyRow(label, sub, key, item) {
    var inp = el('input', { type: 'number', inputmode: 'decimal', min: '0', placeholder: '0', style: 'width:110px' });
    if (npn.lines[key]) inp.value = npn.lines[key].qty;
    inp.addEventListener('input', function () {
      var v = parseFloat(inp.value);
      if (v > 0) npn.lines[key] = { item: item, qty: v }; else delete npn.lines[key];
    });
    return el('div', { 'class': 'p2h-line', style: 'align-items:center' }, [
      el('div', {}, [el('div', { style: 'font-weight:600', text: label }), sub ? el('div', { 'class': 'p2h-note', text: sub }) : null]),
      inp
    ]);
  }

  function screenNpnOrder() {
    wrap.innerHTML = '';
    wrap.appendChild(header('NPN: ' + npn.agency.Name));
    var card = el('div', { 'class': 'p2h-card' });
    var date = el('input', { type: 'date', value: npn.date });
    date.addEventListener('change', function () { npn.date = date.value || today(); });
    card.appendChild(el('label', { text: 'Pickup date' }));
    card.appendChild(date);
    wrap.appendChild(card);

    var main = el('div', { 'class': 'p2h-card' }, [el('p', { 'class': 'p2h-note', text: 'Loading what we have…' })]);
    wrap.appendChild(main);
    var f2fBox = el('div', { 'class': 'p2h-card' });
    var otherBox = el('div', { 'class': 'p2h-card', style: 'display:none' });
    var otherBtn = el('button', { 'class': 'p2h-btn alt', text: 'Other' });
    wrap.appendChild(f2fBox);
    wrap.appendChild(otherBtn); wrap.appendChild(otherBox);

    var cm = el('textarea', { rows: '3', placeholder: 'Comment (for example, which sub-program)' });
    cm.value = npn.comment;
    cm.addEventListener('input', function () { npn.comment = cm.value; });
    wrap.appendChild(el('div', { 'class': 'p2h-card' }, [el('label', { text: 'Comment' }), cm]));

    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Review', onclick: function () {
      if (!Object.keys(npn.lines).length) { toast('Enter at least one amount.'); return; }
      screenNpnReview();
    } }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenNpnAgency }));

    loadNpnStock().then(function (st) {
      npn.stock = st;
      main.innerHTML = '';
      main.appendChild(el('p', { 'class': 'p2h-note', text: 'Locally donated (LD), in pounds' }));
      NPN_MAIN.forEach(function (m) {
        var id = st.idByRef[m[0].toLowerCase()];
        if (!id) return;
        main.appendChild(qtyRow(m[1], null, m[0], { ref: m[0], name: m[1], id: id, uom: 'Pounds' }));
      });
      var f2f = st.list.filter(function (x) { return /^F2F/i.test(x.ref) && x.id; });
      if (!f2f.length) f2fBox.appendChild(el('p', { 'class': 'p2h-note', text: 'No F2F produce on hand at 14th Street right now.' }));
      else {
        f2fBox.appendChild(el('p', { 'class': 'p2h-note', text: 'F2F produce on hand at 14th Street' }));
        f2f.forEach(function (x) { f2fBox.appendChild(qtyRow(x.name, 'On hand: ' + Math.round(x.qty) + ' ' + x.uom, x.ref, x)); });
      }
      var skip = {}; NPN_MAIN.forEach(function (m) { skip[m[0].toLowerCase()] = 1; });
      var others = st.list.filter(function (x) { return x.id && !/^F2F/i.test(x.ref) && !skip[x.ref.toLowerCase()]; });
      otherBtn.addEventListener('click', function () {
        var open = otherBox.style.display === 'none';
        otherBox.style.display = open ? 'block' : 'none';
        if (!open || otherBox.childNodes.length) return;
        var q = el('input', { type: 'search', placeholder: 'Type to find an item at 14th Street' });
        var res = el('div');
        otherBox.appendChild(q); otherBox.appendChild(res);
        function draw() {
          var t = q.value.trim().toLowerCase();
          res.innerHTML = '';
          var hits = others.filter(function (x) { return !t || (x.name + ' ' + x.ref).toLowerCase().indexOf(t) >= 0 || npn.lines[x.ref]; });
          hits.slice(0, 30).forEach(function (x) { res.appendChild(qtyRow(x.name, 'On hand: ' + Math.round(x.qty) + ' ' + x.uom, x.ref, x)); });
          if (hits.length > 30) res.appendChild(el('p', { 'class': 'p2h-note', text: 'Type more to narrow it down.' }));
        }
        q.addEventListener('input', draw);
        draw();
      });
    }).catch(function () {
      main.innerHTML = '';
      main.appendChild(el('div', { 'class': 'p2h-err', text: 'Could not load the items. Are you logged in to P2?' }));
    });
  }

  function npnLineList() {
    return Object.keys(npn.lines).map(function (k) { return npn.lines[k]; });
  }

  function screenNpnReview() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Check the order'));
    var card = el('div', { 'class': 'p2h-card' });
    card.appendChild(el('div', { style: 'font-weight:600', text: npn.agency.Name + ' (' + npn.agency.ReferenceCode + ')' }));
    card.appendChild(el('div', { 'class': 'p2h-note', text: 'Pickup ' + npn.date + ' · 14th Street' }));
    npnLineList().forEach(function (l) {
      card.appendChild(el('div', { 'class': 'p2h-line' }, [el('span', { text: l.item.name }), el('b', { text: l.qty + ' ' + (l.item.uom || '') })]));
    });
    if (npn.comment) card.appendChild(el('p', { 'class': 'p2h-note', text: 'Comment: ' + npn.comment }));
    wrap.appendChild(card);
    wrap.appendChild(el('div', { 'class': 'p2h-warn', text: 'This makes an UNCONFIRMED order in P2. Nothing is released, picked or confirmed.' }));
    var goBtn = el('button', { 'class': 'p2h-btn', text: DEMO ? 'Try it (preview saves nothing)' : 'Create order in P2' });
    goBtn.addEventListener('click', function () { goBtn.disabled = true; screenNpnSend(); });
    wrap.appendChild(goBtn);
    wrap.appendChild(el('button', { 'class': 'p2h-btn alt', text: 'Go back and change', onclick: screenNpnOrder }));
  }

  function formErrors(html) {
    var d = parse(html);
    return Array.prototype.map.call(d.querySelectorAll('.validation-summary-errors li, .field-validation-error'), function (x) { return x.textContent.trim(); }).filter(Boolean);
  }

  function screenNpnSend() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Sending to P2'));
    var log = el('div', { 'class': 'p2h-card p2h-log' });
    wrap.appendChild(log);
    function say(t, cls) { log.appendChild(el('div', { 'class': cls || '', text: t })); }
    var lines = npnLineList(), orderId = null, failed = 0;
    var notes = [npn.comment.trim(), 'Entered with P2 Helper.'].filter(Boolean).join(' ');
    var addPath = '/Agency/' + npn.agency.Id + '/Order/Add';
    say('Creating the order…');
    getHtml(BASE + addPath).then(function (h) {
      var form = parse(h).querySelector('form');
      if (!form || !form.querySelector('[name="PickupDeliveryDate"]')) throw new Error('P2 did not show the new order form.');
      var f = formFields(form);
      setField(f, 'PickupDeliveryDate', p2Date(npn.date));
      setField(f, 'Notes', notes);
      return postForm(new URL(form.getAttribute('action') || (BASE + addPath), location.href).href, f);
    }).then(function (r) {
      var m = (r.url || '').match(/Order\/(\d+)\//) || r.text.match(/\/primarius\/Order\/(\d+)\/Edit/);
      if (!r.ok || !m || m[1] === '0') throw new Error('P2 did not save the order. ' + (formErrors(r.text).join(' ') || ('Status ' + r.status)));
      orderId = m[1];
      say('Order saved.', 'p2h-ok');
      return lines.reduce(function (p, l, i) { return p.then(function () { return addLine(l, i); }); }, Promise.resolve());
    }).then(function () {
      return getJson(BASE + '/Order/' + orderId + '/OrderDetail/GetIndexData' + LIST_Q).then(function (j) {
        var n = rowsOf(j).length;
        if (n === lines.length) say('Done. All ' + n + ' items are on the order.', 'p2h-ok');
        else say('P2 shows ' + n + ' item(s); expected ' + (lines.length - failed) + '. Please check in P2.', 'p2h-warn');
      }).catch(function () { say('Saved. I could not double-check the items, so please check in P2.', 'p2h-warn'); });
    }).catch(function (e) {
      say(e.message, 'p2h-err');
      if (orderId) say('The order was made. Check it in P2 before doing anything else.', 'p2h-warn');
    }).then(function () {
      if (DEMO) say('PREVIEW: nothing was saved in P2.', 'p2h-err');
      else say('Nothing was confirmed. A person must check it and finish in P2.', 'p2h-note');
      if (orderId && !DEMO) wrap.appendChild(el('a', { 'class': 'p2h-btn', style: 'text-align:center;text-decoration:none', href: BASE + '/Order/' + orderId + '/Edit/', text: 'Open it in P2 to check' }));
      wrap.appendChild(el('button', { 'class': 'p2h-btn alt', text: 'Start another', onclick: screenNpnAgency }));
    });

    function addLine(l, i) {
      say('Adding ' + (i + 1) + ' of ' + lines.length + ': ' + l.item.name + '…');
      var base = BASE + '/Order/' + orderId + '/OrderDetail/';
      return Promise.all([
        getHtml(base + 'Add'),
        fetch(base + l.item.id + '/GetProductOrderingDetailValues/', { method: 'POST', credentials: 'same-origin', body: '{}',
          headers: { 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json; charset=utf-8' } })
          .then(function (r) { return r.json(); }).catch(function () { return {}; })
      ]).then(function (res) {
        var form = parse(res[0]).querySelector('form'), d = res[1] || {};
        if (!form) throw new Error('P2 did not show the line item form.');
        var f = formFields(form), w = Number(d.UnitWeight) || 0;
        setField(f, 'ProductId', l.item.id);
        setField(f, 'Quantity', l.qty);
        if (w) { setField(f, 'UnitWeight', w); setField(f, 'Weight', round5(l.qty * w)); }
        // Keep P2's own price and fee for this agency. Produce (F2F, gleaned) has no service fee for NPN.
        setField(f, 'Price', d.Price != null ? d.Price : 0);
        if (/^(F2F|LDGleaned)/i.test(l.item.ref)) { setField(f, 'ServiceFee', 0); setField(f, 'ZeroServiceFee', 'true'); }
        else setField(f, 'ServiceFee', d.ServiceFee != null ? d.ServiceFee : 0);
        setField(f, 'PopulatedProductDefaults', '1');
        return postForm(new URL(form.getAttribute('action') || (base + 'Add'), location.href).href, f).then(function (r) {
          var errs = formErrors(r.text);
          if (!r.ok || errs.length || /"Success"\s*:\s*false/i.test(r.text)) {
            failed++;
            say('Could not add ' + l.item.name + '. ' + (errs.join(' ') || ('Status ' + r.status)), 'p2h-err');
          }
        });
      });
    }
  }


  // ---------- Others: any agency not covered by the other buttons ----------
  // Starts an UNCONFIRMED order with today's date, then opens it in P2 to add items.
  function isOtherAgency(a) {
    var ref = String(a.ReferenceCode || ''), name = String(a.Name || '');
    if (/template/i.test(ref + ' ' + name)) return false;
    if (/^(MPP|CSFP|SBB|HBD)/i.test(ref)) return false;      // mobile pantry + senior sites
    if (isNpnAgency(a) || /^NPN$/i.test(ref)) return false;   // Nonprofit Network
    if (/^U?PA/i.test(ref) || /^UP#/i.test(ref) || /^PN$/i.test(ref)) return false; // Pantry Network
    if (/^SHB$/i.test(ref)) return false; // Senior & Homebound (senior parent)
    return true;
  }
  function screenOtherAgency() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Other orders'));
    var q = el('input', { type: 'search', placeholder: 'Type to find the agency' });
    wrap.appendChild(q);
    var box = el('div', {}, [el('p', { 'class': 'p2h-note', text: 'Loading agencies…' })]);
    wrap.appendChild(box);
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenOrders }));
    var rows = [];
    function draw() {
      var t = q.value.trim().toLowerCase();
      box.innerHTML = '';
      rows.filter(function (a) { return !t || (a.Name + ' ' + a.ReferenceCode).toLowerCase().indexOf(t) >= 0; }).forEach(function (a) {
        box.appendChild(el('button', { 'class': 'p2h-btn alt', onclick: function () { screenOtherStart(a); } },
          [el('div', { text: a.Name }), el('div', { style: 'font-size:14px;font-weight:400;opacity:.75', text: a.ReferenceCode })]));
      });
    }
    q.addEventListener('input', draw);
    getJson(BASE + '/Agency/GetIndexData_Active' + LIST_Q).then(function (j) {
      rows = rowsOf(j).filter(isOtherAgency).sort(function (a, b) { return String(a.Name).localeCompare(String(b.Name)); });
      if (!rows.length) { box.innerHTML = ''; box.appendChild(el('div', { 'class': 'p2h-warn', text: 'No agencies found.' })); return; }
      draw();
    }).catch(function () {
      box.innerHTML = '';
      box.appendChild(el('div', { 'class': 'p2h-err', text: 'Could not load the agencies. Are you logged in to P2?' }));
    });
  }
  function screenOtherStart(a) {
    wrap.innerHTML = '';
    wrap.appendChild(header(a.Name));
    var card = el('div', { 'class': 'p2h-card' });
    var date = el('input', { type: 'date', value: orderDate || today() });
    card.appendChild(el('label', { text: 'Pickup date' }));
    card.appendChild(date);
    var cm = el('textarea', { rows: '2', placeholder: 'Comment (optional)' });
    card.appendChild(el('label', { text: 'Comment' }));
    card.appendChild(cm);
    wrap.appendChild(card);
    wrap.appendChild(el('div', { 'class': 'p2h-warn', text: 'This starts an UNCONFIRMED order in P2 and opens it so you can add items.' }));
    var log = el('div');
    var goBtn = el('button', { 'class': 'p2h-btn', text: DEMO ? 'Try it (preview saves nothing)' : 'Start order and open it' });
    goBtn.addEventListener('click', function () {
      goBtn.disabled = true;
      log.innerHTML = '';
      log.appendChild(el('p', { 'class': 'p2h-note', text: 'Starting the order…' }));
      var addPath = '/Agency/' + a.Id + '/Order/Add';
      getHtml(BASE + addPath).then(function (h) {
        var form = parse(h).querySelector('form');
        if (!form || !form.querySelector('[name="PickupDeliveryDate"]')) throw new Error('P2 did not show the new order form.');
        var f = formFields(form);
        setField(f, 'PickupDeliveryDate', p2Date(date.value || today()));
        setField(f, 'Notes', [cm.value.trim(), 'Entered with P2 Helper.'].filter(Boolean).join(' '));
        return postForm(new URL(form.getAttribute('action') || (BASE + addPath), location.href).href, f);
      }).then(function (r) {
        var m = (r.url || '').match(/Order\/(\d+)\//) || r.text.match(/\/primarius\/Order\/(\d+)\/Edit/);
        if (!r.ok || !m || m[1] === '0') throw new Error('P2 did not save the order. ' + (formErrors(r.text).join(' ') || ('Status ' + r.status)));
        log.innerHTML = '';
        log.appendChild(el('div', { 'class': 'p2h-ok', text: 'Order started. Opening it in P2. Add the items under Line Items.' }));
        if (DEMO) { log.appendChild(el('div', { 'class': 'p2h-err', text: 'PREVIEW: nothing was saved in P2.' })); return; }
        location.href = BASE + '/Order/' + m[1] + '/Edit/';
      }).catch(function (e) {
        goBtn.disabled = false;
        log.innerHTML = '';
        log.appendChild(el('div', { 'class': 'p2h-err', text: e.message }));
      });
    });
    wrap.appendChild(goBtn);
    wrap.appendChild(log);
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenOtherAgency }));
  }


  // ---------- Orowheat (Bimbo) retail pickup ----------
  // Only bread and cakes & pastries. The helper opens P2's own entry page with the
  // pounds filled in; a person checks it and taps Save there. Never receives.
  var oro = null;
  var ORO_ITEMS = [['bread', 1649, 'LDBread', 'Bread & baked goods'], ['cakes', 1650, 'LDCakes', 'Cakes & pastries']];
  function screenOroWhen() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Orowheat pickup'));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Is this pickup from today, or does it need to be backdated?' }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Today', onclick: function () { oro.date = today(); screenOroForm(); } }));
    var card = el('div', { 'class': 'p2h-card' });
    var d = el('input', { type: 'date', max: today() });
    card.appendChild(el('label', { text: 'Backdate to' }));
    card.appendChild(d);
    card.appendChild(el('button', { 'class': 'p2h-btn alt', text: 'Use this date', onclick: function () {
      if (!d.value) { toast('Pick the date first.'); return; }
      oro.date = d.value; screenOroForm();
    } }));
    wrap.appendChild(card);
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenStoreChoice }));
  }
  function screenOroForm() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Orowheat pickup'));
    wrap.appendChild(el('div', { 'class': 'p2h-note', text: 'Pickup date: ' + niceDate(oro.date) + (oro.date === today() ? ' (today)' : ' (backdated)') }));
    var card = el('div', { 'class': 'p2h-card' });
    card.appendChild(el('p', { 'class': 'p2h-note', text: 'Pounds' }));
    ORO_ITEMS.forEach(function (it) {
      var inp = el('input', { type: 'number', inputmode: 'decimal', min: '0', placeholder: '0', style: 'width:110px', value: oro[it[0]] });
      inp.addEventListener('input', function () { oro[it[0]] = inp.value; });
      card.appendChild(el('div', { 'class': 'p2h-line', style: 'align-items:center' }, [el('div', { style: 'font-weight:600', text: it[3] }), inp]));
    });
    wrap.appendChild(card);
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Review', onclick: function () {
      if (!(parseFloat(oro.bread) > 0) && !(parseFloat(oro.cakes) > 0)) { toast('Enter the pounds first.'); return; }
      screenOroReview();
    } }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenOroWhen }));
  }
  function screenOroReview() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Check the Orowheat pickup'));
    var card = el('div', { 'class': 'p2h-card' });
    card.appendChild(el('div', { 'class': 'p2h-note', text: 'Pickup ' + niceDate(oro.date) + ' · Bimbo Bakeries (Orowheat) · 14th Street' }));
    ORO_ITEMS.forEach(function (it) {
      var v = parseFloat(oro[it[0]]) || 0;
      if (v > 0) card.appendChild(el('div', { 'class': 'p2h-line' }, [el('span', { text: it[3] }), el('b', { text: v + ' lbs' })]));
    });
    wrap.appendChild(card);
    if (oro.date !== today()) wrap.appendChild(el('div', { 'class': 'p2h-warn', text: 'Backdated: P2’s entry page has no date box. After saving, set the dates to ' + niceDate(oro.date) + ' on the pre-receipt.' }));
    wrap.appendChild(el('div', { 'class': 'p2h-warn', text: 'You must be logged in to 14th Street - Main. P2 opens with the pounds filled in. Check them, then tap Save in P2. Nothing is received.' }));
    var b = el('button', { 'class': 'p2h-btn', text: DEMO ? 'Open P2 (preview shows a sample)' : 'Open P2 with this filled in' });
    b.addEventListener('click', function () { b.disabled = true; openOroInP2(); });
    wrap.appendChild(b);
    wrap.appendChild(el('button', { 'class': 'p2h-btn alt', text: 'Go back and change', onclick: screenOroForm }));
  }
  // Find the Orowheat route's entry page (falls back to the known route 8, stop 46).
  function findOroAddUrl() {
    return getJson(BASE + '/RetailPickupMobile/GetIndexData_Active' + LIST_Q).then(function (j) {
      var r = rowsOf(j).filter(function (x) { return /orowheat/i.test(x.Name || ''); })[0];
      var rid = r ? r.Id : 8;
      return getHtml(BASE + '/RetailPickupMobile/' + rid + '/PickupDonorIndex').then(function (h) {
        var m = h.match(/RetailPickupMobile\/(\d+)\/Add\?routedetailid=(\d+)/i);
        return m ? BASE + '/RetailPickupMobile/' + m[1] + '/Add?routedetailid=' + m[2] : BASE + '/RetailPickupMobile/' + rid + '/Add?routedetailid=46';
      });
    }).catch(function () { return BASE + '/RetailPickupMobile/8/Add?routedetailid=46'; });
  }
  function openOroInP2() {
    var bar = el('div', { style: 'display:flex;gap:8px;align-items:center;padding:8px 10px;background:#5a9e2f;color:#fff;font:600 15px system-ui,sans-serif' });
    var msg = el('div', { style: 'flex:1', text: 'Opening P2…' });
    var close = el('button', { style: 'background:#fff;color:#3f7d1c;border:0;border-radius:8px;padding:8px 12px;font-weight:600', text: 'Close' });
    bar.appendChild(msg); bar.appendChild(close);
    var shell = el('div', { id: 'p2h-frame', style: 'position:fixed;inset:0;z-index:2147483002;background:#fff;display:flex;flex-direction:column' }, [bar]);
    close.addEventListener('click', function () { shell.remove(); screenStoreChoice(); });
    document.body.appendChild(shell);
    if (DEMO) {
      msg.textContent = 'PREVIEW: real P2 would open here with these pounds filled in.';
      var box = el('div', { style: 'padding:16px;font:16px system-ui,sans-serif' });
      ORO_ITEMS.forEach(function (it) { box.appendChild(el('p', { text: '(' + it[2] + ') ' + it[3] + ': Qty ' + (parseFloat(oro[it[0]]) || 0) })); });
      box.appendChild(el('p', { text: 'Then the person checks it and taps Save.' }));
      shell.appendChild(box);
      return;
    }
    findOroAddUrl().then(function (url) {
      var fr = el('iframe', { src: url, style: 'flex:1;border:0;width:100%' });
      shell.appendChild(fr);
      var filled = false;
      fr.addEventListener('load', function () {
        var doc; try { doc = fr.contentDocument; } catch (e) { doc = null; }
        if (!doc) { msg.textContent = 'P2 opened. Enter the pounds, then tap Save.'; return; }
        if (filled) { msg.textContent = 'Saved page shown. Check it, then tap Close.' + (oro.date !== today() ? ' Set the dates to ' + niceDate(oro.date) + '.' : ''); return; }
        var w = fr.contentWindow, n = 0;
        ORO_ITEMS.forEach(function (it) {
          var v = parseFloat(oro[it[0]]) || 0;
          var pid = Array.prototype.filter.call(doc.querySelectorAll('[name$="ProductId"]'), function (x) { return String(x.value) === String(it[1]); })[0];
          if (!pid) return;
          var row = pid.parentElement;
          while (row && row.querySelectorAll('[name$="ProductId"]').length < 2 && !row.querySelector('[name$="ReceivedQuantity"]')) row = row.parentElement;
          var q = row && row.querySelector('[name$="ReceivedQuantity"]');
          if (!q) return;
          q.value = v;
          ['input', 'change', 'keyup', 'blur'].forEach(function (ev) { q.dispatchEvent(new w.Event(ev, { bubbles: true })); });
          if (w.jQuery) w.jQuery(q).trigger('change');
          var uw = row.querySelector('[name$="UnitWeight"]'), rw = row.querySelector('[name$="ReceivedWeight"]');
          if (rw && uw && !(parseFloat(rw.value) > 0)) rw.value = round5(v * (parseFloat(uw.value) || 1));
          if (v > 0) n++;
        });
        filled = true;
        msg.textContent = n ? 'Check the pounds, then tap Save below.' : 'I could not fill it in. Enter the pounds, then tap Save.';
      });
    });
  }

  // ---------- Store receiving: say or type a stop, fill the Food Rescue stop form ----------
  // Saves the stop form only. Never presses Receive.
  var CATS = [ // checked in this order; first match wins
    { ref: 'LDNon-DairyPer', label: 'Non-dairy perishable', re: /non[\s-]*dairy|deli/ },
    { ref: 'LDNon-Food', label: 'Non-food', re: /non[\s-]*food/ },
    { ref: 'LDNonPerish', label: 'Non-perishable', re: /non[\s-]*perish|\bnp\b|dry|shelf/ },
    { ref: 'LDCakes', label: 'Cakes & pastries', re: /cake|pastr|dessert|donut|doughnut/ },
    { ref: 'LDBread', label: 'Bread', re: /bread|bakery|baked/ },
    { ref: 'LDDairy', label: 'Dairy', re: /dairy|milk|cheese|yogurt/ },
    { ref: 'LDProduceFresh', label: 'Produce', re: /produce|fruit|veg/ },
    { ref: 'LDMeat', label: 'Meat', re: /meat|chicken|beef|pork/ },
    { ref: 'LDEggs', label: 'Eggs', re: /egg/ },
    { ref: 'LDDrinks', label: 'Drinks', re: /drink|beverage|juice|soda|water/ },
    { ref: 'LDFrozenMisc', label: 'Frozen', re: /frozen/ }
  ];
  var NUMW = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
    nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  function wordsToDigits(t) {
    t = t.toLowerCase().replace(/(\d),(\d)/g, '$1$2').replace(/-/g, ' ');
    // "twenty five" -> 25, "six" -> 6
    return t.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\s+(one|two|three|four|five|six|seven|eight|nine)\b/g,
      function (m, a, b) { return String(NUMW[a] + NUMW[b]); })
      .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/g,
      function (m) { return String(NUMW[m]); });
  }
  // "Safeway 50 pounds of bread 25 pounds nonperishables 6 cases pastries"
  function parseStop(text) {
    var t = wordsToDigits(text);
    var first = t.search(/\d/);
    var store = (first < 0 ? t : t.slice(0, first)).replace(/[,.:;]/g, ' ').trim();
    var items = [], unknown = [];
    var re = /(\d+(?:\.\d+)?)\s*(pounds?|lbs?|#)?\s*(?:of\s+)?([^\d]*)/g, m;
    while ((m = re.exec(t))) {
      var what = m[3].replace(/[,.;]/g, ' ').replace(/\band\b/g, ' ').trim();
      var cat = null;
      for (var i = 0; i < CATS.length; i++) if (CATS[i].re.test(what)) { cat = CATS[i]; break; }
      if (cat) items.push({ cat: cat, qty: Math.round(parseFloat(m[1])) });
      else unknown.push(m[0].trim());
    }
    return { store: store, items: items, unknown: unknown };
  }

  function loadStops(route) {
    return getHtml(BASE + '/FoodRescue/' + route + '/FoodRescueStopIndex').then(function (h) {
      var dd = parse(h), seen = {}, stops = [];
      Array.prototype.forEach.call(dd.querySelectorAll('a[href*="routedetailid="]'), function (a) {
        var id = (a.getAttribute('href').match(/routedetailid=(\d+)/i) || [])[1];
        if (!id || seen[id]) return; seen[id] = 1;
        var row = a.closest('tr') || a.parentNode;
        var c = row.cloneNode(true);
        Array.prototype.forEach.call(c.querySelectorAll('a,button,input'), function (x) { if ((x.textContent || '').trim().length < 12) x.remove(); });
        var name = (c.textContent || a.textContent).replace(/\s+/g, ' ').trim() || a.textContent.trim();
        stops.push({ id: id, label: name });
      });
      return stops;
    });
  }
  function matchStop(stops, said) {
    var words = said.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 2; });
    if (!words.length) return null;
    var best = null, score = 0;
    stops.forEach(function (s) {
      var l = s.label.toLowerCase(), n = 0;
      words.forEach(function (w) { if (l.indexOf(w) >= 0) n++; });
      if (n > score) { score = n; best = s; }
    });
    return best;
  }

  function screenStoreEntry(day, route) {
    wrap.innerHTML = '';
    wrap.appendChild(header(day + ' stores'));
    var box = el('div', { 'class': 'p2h-card' });
    wrap.appendChild(box);
    box.appendChild(el('div', { 'class': 'p2h-note', text: 'Loading this route’s stores…' }));
    loadStops(route).then(function (stops) {
      box.innerHTML = '';
      if (!stops.length) {
        box.appendChild(el('div', { 'class': 'p2h-err', text: 'I could not find the stores for this route. Opening it in P2 instead.' }));
        setTimeout(function () { go(BASE + '/FoodRescue/' + route + '/FoodRescueStopIndex'); }, 1500);
        return;
      }
      box.appendChild(el('h2', { text: 'Say or type one store' }));
      box.appendChild(el('div', { 'class': 'p2h-note', text: 'Example: Safeway 50 pounds bread, 25 pounds non-perishable, 30 pounds produce' }));
      var input = el('textarea', { rows: '3', style: 'flex:1', placeholder: 'Store and pounds' });
      var mic = micFor(input, function (t) { input.value = (input.value ? input.value + ' ' : '') + t; });
      box.appendChild(el('div', { 'class': 'p2h-row' }, [input, mic]));
      box.appendChild(el('button', { 'class': 'p2h-btn', text: 'Next: check it', onclick: function () {
        if (!input.value.trim()) { toast('Say or type the store and pounds first.'); return; }
        screenStoreReview(day, route, stops, input.value);
      } }));
    }).catch(function (e) {
      box.innerHTML = '';
      box.appendChild(el('div', { 'class': 'p2h-err', text: 'Could not load the route: ' + e.message + '. Are you logged in?' }));
    });
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: 'Open this route in P2', onclick: function () { go(BASE + '/FoodRescue/' + route + '/FoodRescueStopIndex'); } }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: function () { screenProgram(STORES); } }));
  }

  function screenStoreReview(day, route, stops, said) {
    var p = parseStop(said);
    wrap.innerHTML = '';
    wrap.appendChild(header('Check this stop'));
    wrap.appendChild(el('div', { 'class': 'p2h-note', text: 'You said: “' + said + '”' }));
    var card = el('div', { 'class': 'p2h-card' });
    wrap.appendChild(card);
    card.appendChild(el('h2', { text: 'Store' }));
    var sel = el('select', { 'class': 'p2h-sel' });
    sel.appendChild(el('option', { value: '', text: 'Pick the store…' }));
    var guess = matchStop(stops, p.store);
    stops.forEach(function (s) {
      var o = el('option', { value: s.id, text: s.label });
      if (guess && guess.id === s.id) o.selected = true;
      sel.appendChild(o);
    });
    card.appendChild(sel);
    var card2 = el('div', { 'class': 'p2h-card' });
    wrap.appendChild(card2);
    card2.appendChild(el('h2', { text: 'Pounds' }));
    var inputs = [];
    if (!p.items.length) card2.appendChild(el('div', { 'class': 'p2h-err', text: 'I didn’t catch any amounts. Go back and try again.' }));
    p.items.forEach(function (it) {
      var q = el('input', { type: 'number', inputmode: 'numeric', min: '0', step: '1', value: String(it.qty) });
      inputs.push({ cat: it.cat, input: q });
      card2.appendChild(el('div', { style: 'margin:8px 0' }, [el('label', { text: it.cat.label }), q]));
    });
    if (p.unknown.length) card2.appendChild(el('div', { 'class': 'p2h-warn', text: 'I didn’t understand: ' + p.unknown.join('; ') }));
    var out = el('div');
    wrap.appendChild(out);
    var saveBtn = el('button', { 'class': 'p2h-btn', text: 'Save this stop (not received)', onclick: function () {
      if (!sel.value) { toast('Pick the store first.'); return; }
      var vals = inputs.map(function (x) { return { cat: x.cat, qty: Math.round(Number(x.input.value) || 0) }; }).filter(function (x) { return x.qty > 0; });
      if (!vals.length) { toast('There are no pounds to save.'); return; }
      saveBtn.disabled = true; out.innerHTML = '';
      saveStop(route, sel.value, vals).then(function (msg) {
        out.appendChild(el('div', { 'class': 'p2h-ok', text: msg }));
        out.appendChild(el('div', { 'class': 'p2h-note', text: 'Nothing was received. A person checks it and presses Receive in P2.' }));
        out.appendChild(el('button', { 'class': 'p2h-btn', text: 'Next store', onclick: function () { screenStoreEntry(day, route); } }));
        out.appendChild(el('button', { 'class': 'p2h-btn', style: 'background:#2f6f9e', text: 'Distribute to Lobby & Choice Pantry', onclick: screenDistribute }));
        out.appendChild(el('button', { 'class': 'p2h-btn alt', text: 'Done', onclick: function () { screenStoresDone(route); } }));
      }).catch(function (e) {
        saveBtn.disabled = false;
        out.appendChild(el('div', { 'class': 'p2h-err', text: e.message }));
      });
    } });
    if (p.items.length) wrap.appendChild(saveBtn);
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Try again', onclick: function () { screenStoreEntry(day, route); } }));
  }

  // Fill RequestedQuantity on the stop's form rows that match each category, then Save.
  function saveStop(route, stopId, vals) {
    var url = BASE + '/FoodRescue/' + route + '/FoodRescueAdd?routedetailid=' + stopId;
    return getHtml(url).then(function (h) {
      var dd = parse(h);
      if (/already been entered/i.test(dd.body ? dd.body.textContent : h)) throw new Error('This store already has a pickup entered for this route. Check it in P2.');
      var form = Array.prototype.filter.call(dd.querySelectorAll('form'), function (f) { return f.querySelector('[name$="RequestedQuantity"]'); })[0];
      if (!form) throw new Error('I could not read this store’s form. Please enter it in P2.');
      var qInputs = form.querySelectorAll('[name$="RequestedQuantity"]');
      var missing = [];
      vals.forEach(function (v) {
        var hit = null;
        Array.prototype.forEach.call(qInputs, function (q) {
          var row = q.closest('tr') || q.parentNode;
          var txt = (row.textContent || '').replace(/\s+/g, '');
          if (!hit && txt.toLowerCase().indexOf(v.cat.ref.toLowerCase()) >= 0) hit = q;
        });
        if (hit) hit.value = String(v.qty); else missing.push(v.cat.label);
      });
      if (missing.length) throw new Error('This store has no line for: ' + missing.join(', ') + '. Nothing was saved. Please enter it in P2.');
      var fields = formFields(form);
      var btn = form.querySelector('[name="btnSave"]');
      fields.push(['btnSave', btn ? (btn.value || 'Save') : 'Save']);
      var action = new URL(form.getAttribute('action') || url, location.origin + url).href;
      return postForm(action, fields);
    }).then(function (r) {
      var dd = parse(r.text);
      var errs = Array.prototype.map.call(dd.querySelectorAll('.validation-summary-errors li, .field-validation-error'), function (x) { return x.textContent.trim(); }).filter(Boolean);
      if (!r.ok || errs.length) throw new Error('P2 did not save it. ' + (errs.join(' ') || ('Status ' + r.status)));
      return DEMO ? 'PREVIEW: nothing was saved in P2.' : 'Saved in P2.';
    });
  }

  // ---------- Distribute: Lobby gets what he says, Choice Pantry gets the rest ----------
  // Only saves the two Friday stop forms. Never Process Order or Confirm.
  var LOBBY_STOP = { route: 5, id: 48 }, CP_STOP = { route: 5, id: 47 };
  function fetchPage(url) {
    guard(url);
    return fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('P2 said ' + r.status);
      return r.text().then(function (t) { return { url: r.url || url, doc: parse(t), text: t }; });
    });
  }
  // Read an issue form: each row's category ref, qty input and Limit.
  function readIssueForm(stop) {
    var url = BASE + '/FoodRescue/' + stop.route + '/FoodRescueAdd?routedetailid=' + stop.id;
    return fetchPage(url).then(function (pg) {
      var form = Array.prototype.filter.call(pg.doc.querySelectorAll('form'), function (f) { return f.querySelector('[name$="OrderedQuantity"]'); })[0];
      if (!form) throw new Error('I could not read the ' + (stop === LOBBY_STOP ? 'Lobby' : 'Choice Pantry') + ' form. Please do it in P2.');
      var limitCol = -1;
      Array.prototype.forEach.call(form.querySelectorAll('th'), function (th, i) { if (/limit/i.test(th.textContent)) limitCol = i; });
      var rows = Array.prototype.map.call(form.querySelectorAll('[name$="OrderedQuantity"]'), function (q) {
        var tr = q.closest('tr'), txt = tr ? tr.textContent.replace(/\s+/g, '') : '';
        var cat = null;
        CATS.forEach(function (c) { if (!cat && txt.toLowerCase().indexOf(c.ref.toLowerCase()) >= 0) cat = c; });
        var lim = NaN;
        if (tr && limitCol >= 0 && tr.cells[limitCol]) lim = parseFloat(tr.cells[limitCol].textContent.replace(/[^\d.]/g, ''));
        return { cat: cat, input: q, limit: lim };
      });
      return { url: pg.url, form: form, rows: rows };
    });
  }
  function saveIssueForm(f) {
    var fields = formFields(f.form);
    var btn = f.form.querySelector('[name="btnSave"]');
    fields.push(['btnSave', btn ? (btn.value || 'Save') : 'Save']);
    return Promise.resolve().then(function () {
      var action = new URL(f.form.getAttribute('action') || f.url, new URL(f.url, location.href)).href;
      return postForm(action, fields);
    }).then(function (r) {
      var dd = parse(r.text);
      var errs = Array.prototype.map.call(dd.querySelectorAll('.validation-summary-errors li, .field-validation-error'), function (x) { return x.textContent.trim(); }).filter(Boolean);
      if (!r.ok || errs.length) throw new Error('P2 did not save it. ' + (errs.join(' ') || ('Status ' + r.status)));
    });
  }

  function screenDistribute() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Lobby & Choice Pantry'));
    wrap.appendChild(el('div', { 'class': 'p2h-warn', text: 'Only after the stores are checked and received in P2.' }));
    var box = el('div', { 'class': 'p2h-card' });
    wrap.appendChild(box);
    box.appendChild(el('h2', { text: 'What went to the Lobby?' }));
    box.appendChild(el('div', { 'class': 'p2h-note', text: 'Example: 40 pounds produce, 20 pounds bread. Leave it empty if nothing went to the Lobby.' }));
    var input = el('textarea', { rows: '3', style: 'flex:1', placeholder: 'Pounds for the Lobby' });
    box.appendChild(el('div', { 'class': 'p2h-row' }, [input, micFor(input, function (t) { input.value = (input.value ? input.value + ' ' : '') + t; })]));
    box.appendChild(el('div', { 'class': 'p2h-note', text: 'Everything else in the truck goes to the Choice Pantry.' }));
    var out = el('div');
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Next: check it', onclick: function () { reviewDistribute(input.value, out); } }));
    wrap.appendChild(out);
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: function () { screenProgram(STORES); } }));
  }

  function reviewDistribute(said, out) {
    out.innerHTML = '';
    out.appendChild(el('div', { 'class': 'p2h-note', text: 'Reading what’s in the truck…' }));
    var lobbyWant = parseStop('x ' + (said || '')).items;
    Promise.all([readIssueForm(LOBBY_STOP), readIssueForm(CP_STOP)]).then(function (forms) {
      var lobby = forms[0], cp = forms[1];
      out.innerHTML = '';
      var problems = [];
      var plan = {}; // ref -> {label, limit, lobby, cp}
      cp.rows.forEach(function (r) { if (r.cat) plan[r.cat.ref] = { label: r.cat.label, limit: r.limit, lobby: 0 }; });
      lobbyWant.forEach(function (w) {
        var p = plan[w.cat.ref];
        if (!p) { problems.push('No ' + w.cat.label + ' in the truck.'); return; }
        p.lobby += w.qty;
      });
      var card = el('div', { 'class': 'p2h-card' });
      card.appendChild(el('h2', { text: 'Pounds' }));
      var tbl = el('table', { style: 'width:100%;border-collapse:collapse;font-size:16px' });
      tbl.appendChild(el('tr', {}, [el('th', { text: 'Item', style: 'text-align:left' }), el('th', { text: 'Truck' }), el('th', { text: 'Lobby' }), el('th', { text: 'Choice' })]));
      Object.keys(plan).forEach(function (ref) {
        var p = plan[ref];
        if (isNaN(p.limit)) { problems.push('I could not read how much ' + p.label + ' is in the truck.'); return; }
        if (p.lobby > p.limit) { problems.push('Lobby ' + p.label + ' (' + p.lobby + ') is more than the truck has (' + p.limit + ').'); }
        p.cp = Math.max(0, Math.round(p.limit - p.lobby));
        if (!p.limit && !p.lobby) return;
        tbl.appendChild(el('tr', {}, [el('td', { text: p.label }), el('td', { text: String(p.limit), style: 'text-align:center' }),
          el('td', { text: String(p.lobby), style: 'text-align:center' }), el('td', { text: String(p.cp), style: 'text-align:center' })]));
      });
      card.appendChild(tbl);
      out.appendChild(card);
      problems.forEach(function (t) { out.appendChild(el('div', { 'class': 'p2h-err', text: t })); });
      if (problems.length) { out.appendChild(el('div', { 'class': 'p2h-note', text: 'Fix the Lobby pounds and tap Next again.' })); return; }
      var btn = el('button', { 'class': 'p2h-btn', text: 'Save Lobby and Choice Pantry', onclick: function () {
        btn.disabled = true;
        lobby.rows.forEach(function (r) { r.input.value = r.cat && plan[r.cat.ref] && plan[r.cat.ref].lobby ? String(plan[r.cat.ref].lobby) : ''; });
        cp.rows.forEach(function (r) { r.input.value = r.cat && plan[r.cat.ref] && plan[r.cat.ref].cp ? String(plan[r.cat.ref].cp) : ''; });
        var anyLobby = lobbyWant.length > 0;
        Promise.resolve().then(function () { return anyLobby ? saveIssueForm(lobby) : null; }).then(function () { return saveIssueForm(cp); }).then(function () {
          out.appendChild(el('div', { 'class': 'p2h-ok', text: DEMO ? 'PREVIEW: nothing was saved in P2.' : 'Saved' + (anyLobby ? ' Lobby and' : '') + ' Choice Pantry.' }));
          out.appendChild(el('div', { 'class': 'p2h-note', text: 'Nothing was processed or confirmed. A person checks the dates and finishes in P2.' }));
          out.appendChild(el('button', { 'class': 'p2h-btn', text: 'Done', onclick: screenHome }));
        }).catch(function (e) { btn.disabled = false; out.appendChild(el('div', { 'class': 'p2h-err', text: e.message })); });
      } });
      out.appendChild(btn);
    }).catch(function (e) { out.innerHTML = ''; out.appendChild(el('div', { 'class': 'p2h-err', text: e.message })); });
  }

  function screenStoresDone(route) {
    wrap.innerHTML = '';
    wrap.appendChild(header('Stores done'));
    wrap.appendChild(el('div', { 'class': 'p2h-ok', text: 'All stops are saved.' }));
    wrap.appendChild(el('div', { 'class': 'p2h-card', text: 'Next: check each stop in P2 and press Receive. After that you can come back and tap Distribute, today or on Friday.' }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Open this route in P2', onclick: function () { go(BASE + '/FoodRescue/' + route + '/FoodRescueStopIndex'); } }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn alt', text: 'Home', onclick: screenHome }));
  }

  // ---------- Ask a question: read-only lookups (no prices) ----------
  var inv = null, prodCat = null;
  var STORAGE = [['Dry', /dry/i], ['Refrigerated', /refi?ri?g/i], ['Frozen', /frozen/i]];
  function loadInventory(force) {
    if (inv && !force) return Promise.resolve(inv);
    var q = '?filterscount=0&groupscount=0&sortorder=asc&pagenum=0&pagesize=5000&recordstartindex=0&recordendindex=5000';
    return Promise.all([
      getJson(BASE + '/Inventory/GetIndexData_Active' + q),
      prodCat ? Promise.resolve(null) : getJson(BASE + '/Product/GetIndexData_Active' + q).catch(function () { return null; })
    ]).then(function (res) {
      inv = rowsOf(res[0]);
      if (res[1]) {
        prodCat = {};
        rowsOf(res[1]).forEach(function (r) {
          var ref = r.ReferenceCode || r.ProductRef;
          if (ref) prodCat[ref] = String(r['ProductCategoryId::ProductCategory.Name'] || r.ProductCategoryName || '');
        });
      }
      return inv;
    });
  }
  function storageOf(r) {
    var s = r.ProductStorageName || '';
    for (var i = 0; i < STORAGE.length; i++) if (STORAGE[i][1].test(s)) return STORAGE[i][0];
    return s || 'Other';
  }
  // 14th Street areas (Karen): Mid Warehouse = walk-in, produce, freezer; Back Warehouse = BW holding; Racks; Pantry Week Holding.
  function areaOf(r) {
    var loc = (r.WarehouseLocationName || '').trim();
    if (!/14th Street - Main/i.test(r.WarehouseName || '')) return '';
    if (/^PW\b|pantry\s*week/i.test(loc)) return 'Pantry Week Holding';
    if (/^BW\b|back/i.test(loc)) return 'Back Warehouse';
    if (/walk|prod|freez|frz|cool/i.test(loc)) return 'Mid Warehouse';
    if (/^\d+\s*[-.]/.test(loc)) return 'Racks';
    return 'Other spots';
  }
  function num(n) { n = Number(n) || 0; return (Math.round(n * 10) / 10).toLocaleString(); }
  // One inventory row as a small card: where it is and how much.
  function invRow(r, showName) {
    var uom = r.UnitOfMeasureName || '';
    var lbs = /pound/i.test(uom);
    var qty = lbs ? num(r.Quantity) + ' lbs' : num(r.Quantity) + ' ' + (uom || '') + ' · ' + num(r.Weight) + ' lbs';
    var kids = [];
    if (showName) kids.push(el('div', { style: 'font-weight:600', text: '(' + r.ProductRef + ') ' + (r.ProductName || '') }));
    kids.push(el('div', { text: qty }));
    kids.push(el('div', { style: 'font-size:15px;color:#4a5a48', text: (r.WarehouseName || '') + ' · ' + (r.WarehouseLocationName || '').trim() + (r.PalletRef ? ' · Pallet ' + r.PalletRef : '') }));
    var flags = [];
    if (r.PalletOnHold || r.LocationOnHold || r.ReceiptDetailOnHold) flags.push('ON HOLD');
    if (r.ReceiptRef) flags.push('Receipt ' + r.ReceiptRef);
    if (flags.length) kids.push(el('div', { style: 'font-size:14px;color:#777', text: flags.join(' · ') }));
    return el('div', { 'class': 'p2h-line', style: 'display:block;padding:8px 0;border-bottom:1px solid #e3e8e0' }, kids);
  }
  function showRows(box, rows, opts) {
    box.innerHTML = '';
    if (!rows.length) { box.appendChild(el('div', { 'class': 'p2h-warn', text: 'Nothing found.' })); return; }
    var groups = {}, order = [];
    rows.forEach(function (r) {
      var k = r.ProductRef || '?';
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(r);
    });
    order.sort();
    box.appendChild(el('div', { 'class': 'p2h-note', text: order.length + ' item(s), ' + rows.length + ' pallet(s)' }));
    order.slice(0, 80).forEach(function (k) {
      var g = groups[k], tq = 0, tw = 0;
      g.forEach(function (r) { tq += Number(r.Quantity) || 0; tw += Number(r.Weight) || 0; });
      var uom = g[0].UnitOfMeasureName || '';
      var card = el('div', { 'class': 'p2h-card' });
      card.appendChild(el('h2', { text: '(' + k + ') ' + (g[0].ProductName || '') }));
      card.appendChild(el('div', { 'class': 'p2h-note', text: 'Total: ' + (/pound/i.test(uom) ? num(tq) + ' lbs' : num(tq) + ' ' + uom + ' · ' + num(tw) + ' lbs') +
        (prodCat && prodCat[k] ? '  ·  Funding: ' + prodCat[k] : '') + '  ·  ' + storageOf(g[0]) }));
      g.forEach(function (r) { card.appendChild(invRow(r, false)); });
      box.appendChild(card);
    });
    if (order.length > 80) box.appendChild(el('div', { 'class': 'p2h-warn', text: 'Showing the first 80 items. Type more to narrow it down.' }));
  }

  function screenLookup() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Ask a question'));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Look things up. Nothing here changes P2.' }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Find an item', onclick: screenFindItem }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'What’s in a warehouse', onclick: screenByWarehouse }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Find a pallet', onclick: screenFindPallet }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Agency open orders', onclick: screenAgencyOrders }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Store pickup report (REFB)', onclick: screenPickupReport }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Product history', onclick: screenProductHistory }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Agency history', onclick: screenAgencyHistory }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenHome }));
  }
  function lookupShell(title, build) {
    wrap.innerHTML = '';
    wrap.appendChild(header(title));
    var top = el('div', { 'class': 'p2h-card' });
    var out = el('div');
    wrap.appendChild(top);
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenLookup }));
    wrap.appendChild(out);
    top.appendChild(el('div', { 'class': 'p2h-note', text: 'Loading from P2…' }));
    loadInventory().then(function () { top.innerHTML = ''; build(top, out); })
      .catch(function (e) { top.innerHTML = ''; top.appendChild(el('div', { 'class': 'p2h-err', text: 'Could not load from P2: ' + e.message + '. Are you logged in?' })); });
  }

  function screenFindItem() {
    lookupShell('Find an item', function (top, out) {
      var input = el('input', { type: 'search', placeholder: 'Type or say an item, like eggs' });
      top.appendChild(el('div', { 'class': 'p2h-row' }, [input, micFor(input)]));
      var cats = {};
      inv.forEach(function (r) { var c = prodCat && prodCat[r.ProductRef]; if (c) cats[c] = 1; });
      var sel = el('select', { 'class': 'p2h-sel' });
      sel.appendChild(el('option', { value: '', text: 'Any funding' }));
      Object.keys(cats).sort().forEach(function (c) { sel.appendChild(el('option', { value: c, text: c })); });
      if (Object.keys(cats).length) { top.appendChild(el('label', { text: 'Funding (product category)' })); top.appendChild(sel); }
      function run() {
        var words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
        if (!words.length && !sel.value) { out.innerHTML = ''; return; }
        var rows = inv.filter(function (r) {
          if (sel.value && (!prodCat || prodCat[r.ProductRef] !== sel.value)) return false;
          var t = ((r.ProductRef || '') + ' ' + (r.ProductName || '')).toLowerCase();
          return words.every(function (w) { return t.indexOf(w) >= 0; });
        });
        showRows(out, rows);
      }
      input.addEventListener('input', run);
      sel.addEventListener('change', run);
      input.focus();
    });
  }

  function screenByWarehouse() {
    lookupShell('What’s in a warehouse', function (top, out) {
      var whs = {}, chosen = { wh: '', st: '', loc: '' };
      inv.forEach(function (r) { whs[r.WarehouseName || '?'] = (whs[r.WarehouseName || '?'] || 0) + 1; });
      var whSel = el('select', { 'class': 'p2h-sel' }), stSel = el('select', { 'class': 'p2h-sel' }), locSel = el('select', { 'class': 'p2h-sel' }), arSel = el('select', { 'class': 'p2h-sel' });
      var arLabel = el('label', { text: 'Area at 14th Street' });
      whSel.appendChild(el('option', { value: '', text: 'Any warehouse' }));
      whSel.appendChild(el('option', { value: '__trucks', text: 'All trucks (left to bring back?)' }));
      Object.keys(whs).sort().forEach(function (w) { whSel.appendChild(el('option', { value: w, text: w })); });
      stSel.appendChild(el('option', { value: '', text: 'Any storage' }));
      STORAGE.forEach(function (s) { stSel.appendChild(el('option', { value: s[0], text: s[0] })); });
      top.appendChild(el('label', { text: 'Warehouse' })); top.appendChild(whSel);
      top.appendChild(arLabel); top.appendChild(arSel);
      top.appendChild(el('label', { text: 'Storage' })); top.appendChild(stSel);
      top.appendChild(el('label', { text: 'Location (optional)' })); top.appendChild(locSel);
      function whMatch(r) {
        if (!whSel.value) return true;
        if (whSel.value === '__trucks') return /truck/i.test(r.WarehouseName || '');
        return r.WarehouseName === whSel.value;
      }
      function fillAreas() {
        var is14 = /14th Street - Main/i.test(whSel.value);
        arLabel.style.display = arSel.style.display = is14 ? '' : 'none';
        arSel.innerHTML = '';
        arSel.appendChild(el('option', { value: '', text: 'Any area' }));
        ['Mid Warehouse', 'Back Warehouse', 'Racks', 'Pantry Week Holding', 'Other spots'].forEach(function (a) { arSel.appendChild(el('option', { value: a, text: a })); });
      }
      function fillLocs() {
        var locs = {};
        inv.forEach(function (r) {
          if (!whMatch(r)) return;
          if (arSel.value && areaOf(r) !== arSel.value) return;
          if (stSel.value && storageOf(r) !== stSel.value) return;
          locs[(r.WarehouseLocationName || '').trim()] = 1;
        });
        locSel.innerHTML = '';
        locSel.appendChild(el('option', { value: '', text: 'Any location' }));
        Object.keys(locs).sort().forEach(function (l) { if (l) locSel.appendChild(el('option', { value: l, text: l })); });
      }
      function run() {
        if (!whSel.value && !stSel.value && !locSel.value) { out.innerHTML = ''; return; }
        showRows(out, inv.filter(function (r) {
          return whMatch(r) && (!arSel.value || areaOf(r) === arSel.value) && (!stSel.value || storageOf(r) === stSel.value) &&
            (!locSel.value || (r.WarehouseLocationName || '').trim() === locSel.value);
        }));
      }
      whSel.addEventListener('change', function () { arSel.value = ''; fillAreas(); fillLocs(); run(); });
      arSel.addEventListener('change', function () { fillLocs(); run(); });
      stSel.addEventListener('change', function () { fillLocs(); run(); });
      locSel.addEventListener('change', run);
      fillAreas(); fillLocs();
    });
  }

  function screenFindPallet() {
    lookupShell('Find a pallet', function (top, out) {
      var input = el('input', { type: 'search', inputmode: 'numeric', placeholder: 'Pallet number' });
      top.appendChild(el('div', { 'class': 'p2h-row' }, [input, micFor(input)]));
      input.addEventListener('input', function () {
        var v = input.value.replace(/\D/g, '');
        if (!v) { out.innerHTML = ''; return; }
        var exact = inv.filter(function (r) { return String(r.PalletRef) === v; });
        showRows(out, exact.length ? exact : inv.filter(function (r) { return String(r.PalletRef || '').indexOf(v) >= 0; }));
      });
      input.focus();
    });
  }

  function screenAgencyOrders() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Agency open orders'));
    var top = el('div', { 'class': 'p2h-card' }), out = el('div');
    wrap.appendChild(top);
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: screenLookup }));
    wrap.appendChild(out);
    top.appendChild(el('div', { 'class': 'p2h-note', text: 'Loading open orders…' }));
    getJson(BASE + '/Order/GetIndexData_OpenOrders?filterscount=0&groupscount=0&sortorder=asc&pagenum=0&pagesize=2000&recordstartindex=0&recordendindex=2000').then(function (j) {
      var orders = rowsOf(j);
      top.innerHTML = '';
      var input = el('input', { type: 'search', placeholder: 'Type or say the agency' });
      top.appendChild(el('div', { 'class': 'p2h-row' }, [input, micFor(input)]));
      top.appendChild(el('div', { 'class': 'p2h-note', text: orders.length + ' open orders in all. Leave it empty to see them all.' }));
      function run() {
        var words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
        var rows = orders.filter(function (o) {
          var t = ((o.AgencyRef || '') + ' ' + (o.AgencyName || '') + ' ' + (o.ReferenceCode || '')).toLowerCase();
          return words.every(function (w) { return t.indexOf(w) >= 0; });
        });
        out.innerHTML = '';
        if (!rows.length) { out.appendChild(el('div', { 'class': 'p2h-warn', text: 'No open orders found.' })); return; }
        rows.slice(0, 100).forEach(function (o) {
          out.appendChild(el('div', { 'class': 'p2h-card' }, [
            el('div', { style: 'font-weight:600', text: (o.AgencyDisp || o.AgencyName || '') }),
            el('div', { text: 'Order ' + (o.ReferenceCode || '') + ' · ' + (o.SystemOrderStatusName || '') }),
            el('div', { style: 'font-size:15px;color:#4a5a48', text: 'Pickup ' + p2When(o.PickupDeliveryDate) + ' · ' + num(o.TotalWeight) + ' lbs · ' + num(o.TotalCaseCount) + ' cases' + (o.PickupWarehouse ? ' · ' + o.PickupWarehouse : '') }),
            el('button', { 'class': 'p2h-btn small alt', text: 'Open in P2', onclick: function () { go(BASE + '/Order/' + o.Id + '/Edit/'); } })
          ]));
        });
      }
      input.addEventListener('input', run);
      run();
    }).catch(function (e) { top.innerHTML = ''; top.appendChild(el('div', { 'class': 'p2h-err', text: 'Could not load orders: ' + e.message })); });
  }
  function p2When(v) {
    var m = /Date\((\d+)\)/.exec(v || '');
    if (!m) return v ? String(v).split('T')[0] : '?';
    var d = new Date(Number(m[1]));
    return (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear();
  }

  // ---------- History: one product, or one agency (read only) ----------
  var HQ = 'filterscount=0&groupscount=0&sortorder=desc&pagenum=0&pagesize=5000&recordstartindex=0&recordendindex=5000';
  var histRun = 0; // a newer search cancels an older one
  function gridRows(path) { return getJson(BASE + path + (path.indexOf('?') < 0 ? '?' : '&') + HQ).then(rowsOf); }
  // Load many things, a few at a time.
  function pool(items, fn, onStep) {
    var i = 0, done = 0;
    function worker() {
      if (i >= items.length) return Promise.resolve();
      return fn(items[i++]).then(function () { done++; if (onStep) onStep(done, items.length); return worker(); });
    }
    var w = []; for (var k = 0; k < 6; k++) w.push(worker());
    return Promise.all(w);
  }
  function amt(q, uom, w) {
    if (!uom) return num(q) + (Math.abs(q - w) > 0.05 ? ' (' + num(w) + ' lbs)' : ' lbs');
    return /pound/i.test(uom) ? num(q) + ' lbs' : num(q) + ' ' + uom + ' · ' + num(w) + ' lbs';
  }
  // Date boxes plus quick buttons. Empty boxes mean all dates.
  function dateRange(box, onChange, thisMonth) {
    var from = el('input', { type: 'date' }), to = el('input', { type: 'date' });
    function set(a, b) { from.value = a; to.value = b; onChange(); }
    function month(back) {
      var n = new Date();
      set(isoDay(new Date(n.getFullYear(), n.getMonth() - back, 1, 12)), isoDay(new Date(n.getFullYear(), n.getMonth() - back + 1, 0, 12)));
    }
    box.appendChild(el('div', { 'class': 'p2h-row', style: 'margin-top:10px;flex-wrap:wrap' }, [
      el('button', { type: 'button', 'class': 'p2h-btn small alt', text: 'All dates', onclick: function () { set('', ''); } }),
      el('button', { type: 'button', 'class': 'p2h-btn small alt', text: 'This month', onclick: function () { month(0); } }),
      el('button', { type: 'button', 'class': 'p2h-btn small alt', text: 'Last month', onclick: function () { month(1); } })
    ]));
    box.appendChild(el('div', { 'class': 'p2h-two' }, [el('div', {}, [el('label', { text: 'From' }), from]), el('div', {}, [el('label', { text: 'To' }), to])]));
    from.addEventListener('change', onChange); to.addEventListener('change', onChange);
    if (thisMonth) month(0);
    return {
      all: function () { return !from.value && !to.value; },
      has: function (ms) {
        if (!from.value && !to.value) return true;
        if (isNaN(ms)) return false;
        return (!from.value || ms >= new Date(from.value + 'T00:00:00').getTime()) && (!to.value || ms <= new Date(to.value + 'T23:59:59').getTime());
      }
    };
  }
  function histShell(title, load, build) {
    histRun++;
    wrap.innerHTML = '';
    wrap.appendChild(header(title));
    var top = el('div', { 'class': 'p2h-card' }), out = el('div');
    wrap.appendChild(top);
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '← Back', onclick: function () { histRun++; screenLookup(); } }));
    wrap.appendChild(out);
    top.appendChild(el('div', { 'class': 'p2h-note', text: 'Loading from P2…' }));
    load().then(function (list) { top.innerHTML = ''; build(top, out, list); }).catch(function (e) {
      top.innerHTML = ''; top.appendChild(el('div', { 'class': 'p2h-err', text: 'Could not load from P2: ' + e.message + '. Are you logged in?' }));
    });
  }
  function errBox(box, e) { box.innerHTML = ''; box.appendChild(el('div', { 'class': 'p2h-err', text: 'Could not load the history: ' + e.message })); }
  function openBtn(url) { return el('button', { 'class': 'p2h-btn small alt', style: 'margin-top:6px', text: 'Open in P2', onclick: function () { go(url); } }); }

  // ----- Product history -----
  var histProducts = null;
  function loadHistProducts() {
    if (histProducts) return Promise.resolve(histProducts);
    return gridRows('/Product/GetIndexData_Active').then(function (a) { // active products only
      histProducts = a.filter(function (r) { return r.Id && r.ReferenceCode; }).map(function (r) {
        var ref = String(r.ReferenceCode).trim();
        return { id: r.Id, ref: ref, name: r.Name || '', uom: r['UnitOfMeasureId::UnitOfMeasure.Name'] || r.UnitOfMeasureName || '', label: '(' + ref + ') ' + (r.Name || '') };
      }).sort(function (x, y) { return x.label.localeCompare(y.label); });
      return histProducts;
    });
  }
  // What an adjustment really did, in plain words.
  function adjWords(r) {
    var why = String(r.AdjustmentReason || ''), log = String(r.TransactionLog || ''), note = String(r.Comment || '').trim(), wh = r.WarehouseName || '?';
    var tf = /Product Transform - (.+?) To (.+)$/i.exec(log);
    if (/^Transform Out/i.test(why)) return 'Turned into ' + (tf ? tf[2].trim() : 'another product');
    if (/^Transform In/i.test(why)) return 'Made from ' + (tf ? tf[1].trim() : 'another product');
    if (/^08 /.test(why)) return 'Moved out of ' + wh;
    if (/^09 /.test(why)) return 'Moved into ' + wh;
    if (/^Food Box Adjustments Out/i.test(why) || /^Food Box Adjustments In/i.test(why)) {
      var fb = /Food Box (\S+?)\.(\s|$)/i.exec(note);
      return (/Out$/i.test(why) ? 'Used in food box ' : 'Made as food box ') + (fb ? fb[1] : '');
    }
    if (/^Credit Memo/i.test(why)) return (note || 'Credit memo');
    if (/^Debit Memo/i.test(why)) return 'Debit memo on receipt ' + (r.ReceiptRef || '?');
    if (/Assign_PalletID/i.test(why)) return /initial/i.test(note) ? 'Starting inventory' : (note || 'Pallet assigned');
    return why + (note ? ': ' + note : '');
  }
  function sameRef(a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); }

  // Everything that moved these products (one or many): receipts, orders, adjustments.
  function loadProductHistory(ps) {
    var ev = [], jobs = [], seen = {}, byId = {}, byRef = {}, onHand = {};
    ps.forEach(function (p) { byId[p.id] = p; byRef[p.ref.toLowerCase()] = p; onHand[p.id] = [0, 0]; });
    function which(l) { return l.ProductId != null ? byId[l.ProductId] : byRef[String(l.ProductRef || '').trim().toLowerCase()]; }
    function job(r, rec) { var k = (rec ? 'r' : 'o') + r.Id; if (!seen[k]) { seen[k] = 1; jobs.push({ r: r, rec: rec }); } }
    function lists(p) {
      var b = '/Product/' + p.id, q = '?productId=' + p.id;
      return Promise.all([
        gridRows(b + '/Receipt/GetIndexData_ProductReceipts' + q),
        gridRows(b + '/Order/GetIndexData_OpenProductOrders' + q),
        gridRows(b + '/Order/GetIndexData_CompletedProductOrders' + q),
        gridRows(b + '/InventoryAdjustment/GetIndexData_ProductInventoryAdjustments' + q)
      ]).then(function (a) {
        a[0].forEach(function (r) { job(r, true); });
        // Credit memos already show up as adjustments, so skip them here.
        a[1].concat(a[2]).forEach(function (o) { if ((o.SystemOrderTypeName || 'Order') === 'Order') job(o, false); });
        a[3].forEach(function (r) {
          // P2 already puts "99 Change Original Qty Received" into the receipt's own amount.
          if (/^99 /.test(r.AdjustmentReason || '')) return;
          var tf = /Product Transform - (.+?) To (.+)$/i.exec(r.TransactionLog || '');
          ev.push({ p: p, ms: whenMs(r.EffectiveOn), kind: 'adj', q: Number(r.Quantity) || 0, w: Number(r.Weight) || 0, title: adjWords(r), reason: r.AdjustmentReason || '',
            sub: (r.WarehouseName || '') + ' · ' + String(r.WarehouseLocationName || '').trim() + (r.PalletRef ? ' · Pallet ' + r.PalletRef : '') + (r.AdjustedBy ? ' · ' + r.AdjustedBy : ''),
            other: tf ? (sameRef(tf[1], p.ref) ? tf[2] : tf[1]).trim() : null });
        });
      });
    }
    function lines(j) {
      var r = j.r;
      return gridRows((j.rec ? '/Receipt/' + r.Id + '/ReceiptDetail' : '/Order/' + r.Id + '/OrderDetail') + '/GetIndexData').then(function (ls) {
        var sum = {};
        ls.forEach(function (l) {
          var p = which(l); if (!p) return;
          var gone = j.rec || l.PickedCompleteDate || /confirmed/i.test(r.SystemOrderStatusName || '');
          var kind = j.rec ? 'in' : gone ? 'out' : 'wait', k = p.id + kind;
          var t = sum[k] || (sum[k] = { p: p, kind: kind, q: 0, w: 0 });
          t.q += Number(j.rec ? l.ReceivedQuantity : l.Quantity) || 0; t.w += Number(j.rec ? l.ReceivedWeight : l.Weight) || 0;
        });
        Object.keys(sum).forEach(function (k) {
          var t = sum[k]; if (!t.q) return;
          if (j.rec) {
            t.ms = whenMs(r.DonorInvoiceDate || r.ExpectedDate); t.title = 'Received from ' + (r.ContributorDisp || r.ContributorName || '?');
            t.doc = 'Receipt '; t.no = String(r.ReferenceCode || '').trim(); t.sub = (r.IsConfirmed ? '' : ' · not confirmed'); t.url = BASE + '/Receipt/' + r.Id + '/Edit/';
          } else {
            t.q = -t.q; t.w = -t.w; t.ms = whenMs(r.PickupDeliveryDate); t.title = 'To ' + (r.AgencyDisp || r.AgencyName || '?');
            t.doc = 'Order '; t.no = String(r.ReferenceCode || '').trim(); t.sub = ' · ' + (r.SystemOrderStatusName || '') + (t.kind === 'wait' ? ' · not picked yet, still on hand' : ''); t.url = BASE + '/Order/' + r.Id + '/Edit/';
          }
          ev.push(t);
        });
      });
    }
    return Promise.all([pool(ps, lists), gridRows('/Inventory/GetIndexData_Active')]).then(function (a) {
      a[1].forEach(function (r) { var p = byRef[String(r.ProductRef || '').trim().toLowerCase()]; if (p) { onHand[p.id][0] += Number(r.Quantity) || 0; onHand[p.id][1] += Number(r.Weight) || 0; } });
      return { ev: ev, onHand: onHand, load: load };
    });
    // Read the lines only for receipts and orders in the dates picked, and each one only once.
    function load(inDates, step) {
      var need = jobs.filter(function (j) { return inDates(whenMs(j.rec ? j.r.DonorInvoiceDate || j.r.ExpectedDate : j.r.PickupDeliveryDate)); });
      return pool(need, function (j) {
        if (!j.got) j.got = lines(j).catch(function (e) { j.got = null; throw e; });
        return j.got;
      }, step).then(function () { ev.sort(function (x, y) { return byDate(x.ms, y.ms); }); });
    }
  }

  // "eggs" finds Egg and Eggs, but not eggplant or veggies.
  function wordHit(p, w) {
    var t = p.label.toLowerCase();
    if (t.indexOf(w) >= 0) return true;
    var one = w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
    return one !== w && one.length > 2 && p.name.toLowerCase().split(/[^a-z0-9]+/).indexOf(one) >= 0;
  }
  function screenProductHistory() {
    histShell('Product history', function () {
      return Promise.all([loadHistProducts(), gridRows('/Inventory/GetIndexData_Active')]).then(function (a) {
        var have = {};
        a[1].forEach(function (r) {
          var k = String(r.ProductRef || '').trim().toLowerCase(), h = have[k] || (have[k] = [0, 0]);
          h[0] += Number(r.Quantity) || 0; h[1] += Number(r.Weight) || 0;
        });
        a[0].forEach(function (p) { p.have = have[p.ref.toLowerCase()] || [0, 0]; });
        return a[0];
      });
    }, function (top, out, list) {
      var data = null, cur = null, movesOn = false, range;
      var find = el('input', { type: 'search', placeholder: 'Type or say a product, like eggs', autocomplete: 'off' });
      top.appendChild(el('div', { 'class': 'p2h-row' }, [find, micFor(find)]));
      find.addEventListener('input', showList);
      find.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        var b = out.querySelector('.p2h-btn, .p2h-card'); if (!cur && b) b.click();
      });
      function showList() {
        histRun++; cur = data = null; out.innerHTML = '';
        var words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
        if (!words.length) return;
        var hits = list.filter(function (p) { return words.every(function (w) { return wordHit(p, w); }); });
        if (!hits.length) { out.appendChild(el('div', { 'class': 'p2h-warn', text: 'No match. Try fewer letters.' })); return; }
        // In stock first, then A to Z.
        hits.sort(function (x, y) { return (y.have[0] > 0) - (x.have[0] > 0) || x.label.localeCompare(y.label); });
        var lbs = hits.reduce(function (n, p) { return n + p.have[1]; }, 0);
        out.appendChild(el('div', { 'class': 'p2h-note', text: hits.length + ' product(s), ' + num(lbs) + ' lbs on hand in all. See them all together, or tap one.' }));
        if (hits.length > 1) out.appendChild(el('button', { type: 'button', 'class': 'p2h-btn', text: 'Show all transactions for these ' + hits.length, onclick: function () { together(hits); } }));
        more(out, hits, function (p) {
          return el('button', { type: 'button', 'class': 'p2h-card', style: 'display:block;width:100%;text-align:left;border:0;font:inherit;color:inherit;margin:6px 0;cursor:pointer', onclick: function () { start([p]); } }, [
            el('div', { style: 'font-weight:600', text: p.label }),
            el('div', { 'class': 'p2h-note', text: p.have[0] ? 'On hand: ' + amt(p.have[0], p.uom, p.have[1]) : 'None on hand' })
          ]);
        });
      }
      range = dateRange(top, function () { if (data) refresh(); }, true);
      var kind = el('select', { 'class': 'p2h-sel' }, [['', 'Everything'], ['in', 'Received'], ['out', 'Orders'], ['adj', 'Adjustments']].map(function (k) { return el('option', { value: k[0], text: k[1] }); }));
      kind.addEventListener('change', function () { if (data) draw(); });
      top.appendChild(el('label', { text: 'Show' })); top.appendChild(kind);
      function together(hits) {
        if (hits.length > 60) { toast('That matches ' + hits.length + ' products. Type a longer word first.'); return; }
        start(hits);
      }
      // cur = the products being shown (one, or every match).
      function start(ps) {
        var run = ++histRun; cur = ps; data = null; out.innerHTML = '';
        out.appendChild(el('div', { 'class': 'p2h-note', text: 'Loading history…' }));
        loadProductHistory(ps).then(function (r) { if (run === histRun) { data = r; refresh(); } }, function (e) { if (run === histRun) errBox(out, e); });
      }
      function refresh() {
        var run = ++histRun, note = el('div', { 'class': 'p2h-note', text: 'Loading history…' });
        out.innerHTML = ''; out.appendChild(note);
        data.load(range.has, function (d, n) { note.textContent = 'Loading ' + d + ' of ' + n + '…'; })
          .then(function () { if (run === histRun) draw(); }, function (e) { if (run === histRun) errBox(out, e); });
      }
      function draw() {
        out.innerHTML = '';
        out.appendChild(el('button', { 'class': 'p2h-btn small alt', style: 'margin-top:8px', text: '← Back to the list', onclick: showList }));
        var ev = data.ev.filter(function (e) { return range.has(e.ms); });
        var one = cur.length === 1 ? cur[0] : null;
        // Many products can be in cases, units or pounds, so together they are added up in pounds.
        function total(q, w) { return one ? amt(q, one.uom, w) : num(w) + ' lbs'; }
        var hand = cur.reduce(function (n, p) { var h = data.onHand[p.id]; return [n[0] + h[0], n[1] + h[1]]; }, [0, 0]);
        var t = { inn: [0, 0], out: [0, 0], adj: [0, 0], wait: [0, 0] };
        var isMove = /^(08 |09 |Combine Pallets|Split Pallet)/i, mq = {};
        ev.forEach(function (e) {
          var k = t[e.kind === 'in' ? 'inn' : e.kind]; k[0] += e.q; k[1] += e.w;
          if (isMove.test(e.reason || '')) mq[e.p.id] = (mq[e.p.id] || 0) + e.q;
        });
        var card = el('div', { 'class': 'p2h-card' });
        card.appendChild(el('h2', { text: one ? one.label : '“' + find.value.trim() + '”: ' + cur.length + ' products together' }));
        function line(a, b, bold) { card.appendChild(el('div', { 'class': 'p2h-line' }, [el('span', { text: a }), el('b', { style: bold ? 'font-size:19px' : '', text: b })])); }
        line('Received', total(t.inn[0], t.inn[1]));
        line('Went out on orders', total(-t.out[0], -t.out[1]));
        line('Adjustments (net)', total(t.adj[0], t.adj[1]));
        line('On hand now', total(hand[0], hand[1]), true);
        if (t.wait[0]) card.appendChild(el('div', { 'class': 'p2h-note', text: 'Ordered but not picked yet: ' + total(-t.wait[0], -t.wait[1]) }));
        if (range.all()) {
          var calc = {};
          data.ev.forEach(function (e) { if (e.kind !== 'wait') calc[e.p.id] = (calc[e.p.id] || 0) + e.q; });
          var off = cur.filter(function (p) { return Math.abs((calc[p.id] || 0) - data.onHand[p.id][0]) >= 0.5; });
          card.appendChild(el('div', { 'class': off.length ? 'p2h-warn' : 'p2h-ok', text: !off.length ? (one ? 'It adds up to what P2 has on hand.' : 'Every product adds up to what P2 has on hand.') :
            'It doesn’t add up. ' + off.map(function (p) { return p.ref + ': the history says ' + num(calc[p.id]) + ', but P2 has ' + num(data.onHand[p.id][0]) + '.'; }).join(' ') }));
        }
        out.appendChild(card);
        // Links to the products this one was turned into or made from (cases and units).
        if (one) {
        var others = {}; data.ev.forEach(function (e) { if (e.other) others[e.other.toLowerCase()] = 1; });
        others[(/\.u$/i.test(one.ref) ? one.ref.replace(/\.u$/i, '') : one.ref + '.u').toLowerCase()] = 1;
        list.forEach(function (p) {
          if (p.id !== one.id && others[p.ref.toLowerCase()]) out.appendChild(el('button', { 'class': 'p2h-btn small alt', style: 'margin:0 6px 8px 0', text: 'See ' + p.ref + ' too', onclick: function () { start([p]); } }));
        });
        }
        var moves = ev.filter(function (e) { return isMove.test(e.reason || ''); });
        // Only hide moves when they cancel out, so nothing that changes the total is ever hidden.
        var canHide = moves.length && Object.keys(mq).every(function (k) { return Math.abs(mq[k]) < 0.05; });
        var rows = ev.filter(function (e) {
          if (canHide && !movesOn && isMove.test(e.reason || '')) return false;
          return !kind.value || e.kind === kind.value || (kind.value === 'out' && e.kind === 'wait');
        });
        if (canHide && (!kind.value || kind.value === 'adj')) out.appendChild(el('button', { 'class': 'p2h-btn small alt', style: 'display:block;margin:4px 0 8px', text: (movesOn ? 'Hide ' : 'Show ') + moves.length + ' warehouse and pallet moves', onclick: function () { movesOn = !movesOn; draw(); } }));
        out.appendChild(el('div', { 'class': 'p2h-note', text: 'Oldest first. Receipts use the Donor Invoice Date, orders the pickup date, adjustments the Effective On date.' }));
        if (!rows.length) { out.appendChild(el('div', { 'class': 'p2h-warn', text: range.all() ? 'Nothing found.' : 'Nothing found for these dates. Tap “All dates” to see older ones.' })); return; }
        more(out, rows, function (e) {
          var color = e.kind === 'wait' ? '#777' : e.q < 0 ? '#b3261e' : '#2f6b12';
          return el('div', { 'class': 'p2h-card', style: 'margin:6px 0' }, [
            el('div', { style: 'display:flex;justify-content:space-between;gap:8px' }, [el('span', { 'class': 'p2h-note', text: histDay(e.ms) }), el('b', { style: 'color:' + color + ';text-align:right', text: (e.q > 0 ? '+' : '') + amt(e.q, e.p.uom, e.w) })]),
            one ? null : el('div', { style: 'color:#3f7d1c;font-weight:600', text: e.p.label }),
            el('div', { style: 'font-weight:600', text: e.title }),
            el('div', { 'class': 'p2h-note' }, e.url ? [e.doc, el('a', { href: (DEMO ? P2_SITE : '') + e.url, style: 'color:#3f7d1c', text: e.no }), e.sub] : [e.sub]),
            e.url ? openBtn(e.url) : null
          ]);
        });
      }
    });
  }
  // Oldest first; anything with no date goes last.
  function byDate(a, b) { return (isNaN(a) ? 9e15 : a) - (isNaN(b) ? 9e15 : b); }
  function histDay(ms) { return isNaN(ms) ? 'No date' : p2When('/Date(' + ms + ')/'); }
  // Show 40 at a time so the phone stays quick.
  function more(out, rows, make) {
    var box = el('div'), n = 0, btn = el('button', { 'class': 'p2h-btn alt', onclick: add });
    out.appendChild(box); out.appendChild(btn);
    function add() {
      rows.slice(n, n + 40).forEach(function (r) { box.appendChild(make(r)); });
      n += 40;
      if (n >= rows.length) btn.style.display = 'none'; else btn.textContent = 'Show more (' + (rows.length - n) + ' left)';
    }
    add();
  }

  // ----- Agency history -----
  var ORDER_TYPES = [['warehouse', 'Warehouse orders'], ['rescue', 'Food rescue'], ['pickup', 'Agency pickups'], ['store', 'Other store pickups'],
    ['mobile', 'Mobile pantry'], ['alloc', 'Allocations'], ['memo', 'Other credit memos']];
  function typeName(k) { return ORDER_TYPES.filter(function (t) { return t[0] === k; })[0][1]; }
  function orderType(o) {
    var ref = String(o.ReferenceCode || '').trim(), from = o.EntryOrigin || '';
    if (/FoodRescue/i.test(from) || /^FOODRESC/i.test(ref)) return 'rescue';
    if (/AgencyPickup/i.test(from) || /^AGPCKUP/i.test(ref)) return 'pickup';
    if (/^RetailPickup/i.test(from) || o.RetailPickup) return 'store';
    if (/MobilePantry/i.test(from)) return 'mobile';
    if (/Allocation/i.test(from)) return 'alloc';
    return 'warehouse';
  }
  // A credit memo goes with the order it takes back (P2 names that order in the memo's inventory adjustment), so hiding pickups hides their memos too.
  function setTypes(list, adjs) {
    var byNo = {};
    list.forEach(function (o) {
      if (o.SystemOrderTypeName === 'CreditMemo') return;
      o._type = orderType(o); byNo[String(o.ReferenceCode || '').trim()] = o._type;
    });
    var memoFor = {};
    adjs.forEach(function (r) { var m = /Credit Memo (\S+) for Order (\S+)/i.exec(r.Comment || ''); if (m) memoFor[m[1]] = m[2]; });
    list.forEach(function (o) {
      if (o.SystemOrderTypeName !== 'CreditMemo') return;
      var src = memoFor[String(o.ReferenceCode || '').trim()];
      o._type = src ? byNo[src] || orderType({ ReferenceCode: src, RetailPickup: o.RetailPickup }) : 'memo';
    });
  }
  function screenAgencyHistory() {
    var uoms = {}; // product id -> Case, Each, Pounds
    histShell('Agency history', function () {
      return Promise.all([gridRows('/Agency/GetIndexData_Active'), loadHistProducts()]).then(function (a) {
        a[1].forEach(function (p) { uoms[p.id] = p.uom; });
        return toPeople(a[0]);
      }).then(function (l) { return l.sort(function (x, y) { return x.label.localeCompare(y.label); }); });
    }, function (top, out, list) {
      var cur = null, orders = null, lines = {}, range;
      top.appendChild(picker('Agency name or reference', function () { return list; }, function (a) { if (a) start(a); }, true));
      range = dateRange(top, function () { if (orders) show(); }, true);
      // Drop-down with a checkbox for each kind of order. Choices stay put when the agency or dates change.
      var hide = {}, sum = el('summary', { 'class': 'p2h-sel', style: 'cursor:pointer;padding:10px;border:1px solid #b9c4b5;border-radius:8px;background:#fff' }), checks = el('div', { style: 'padding:6px 4px' });
      top.appendChild(el('label', { text: 'Types to include' }));
      top.appendChild(el('details', {}, [sum, checks]));
      // Product list: only what this agency got, for the dates and types picked.
      var prodPick = null, prodSel = el('select', { 'class': 'p2h-sel' });
      top.appendChild(el('label', { text: 'Product' }));
      top.appendChild(prodSel);
      prodSel.addEventListener('change', function () {
        var o = prodSel.options[prodSel.selectedIndex];
        prodPick = prodSel.value ? { ref: prodSel.value, label: o.textContent } : null;
        if (orders) show();
      });
      function drawProducts(prod) {
        var all = Object.keys(prod).map(function (k) { return { ref: k, label: '(' + k + ') ' + prod[k].name }; });
        if (prodPick && !prod[prodPick.ref]) all.push(prodPick);
        all.sort(function (x, y) { return x.label.localeCompare(y.label); });
        prodSel.innerHTML = '';
        prodSel.appendChild(el('option', { value: '', text: 'All products' }));
        all.forEach(function (p) { prodSel.appendChild(el('option', { value: p.ref, text: p.label })); });
        prodSel.value = prodPick ? prodPick.ref : '';
      }
      drawProducts({});
      // One product: a plain list of date, quantity and weight.
      function drawOne(rows, card) {
        var got = [], q = 0, w = 0, uom = '';
        rows.forEach(function (o) {
          lines[o.Id].forEach(function (l) {
            if ((l.ProductRef || '?') !== prodPick.ref) return;
            q += Number(l.Quantity) || 0; w += Number(l.Weight) || 0; uom = uoms[l.ProductId] || uom;
            got.push({ o: o, l: l });
          });
        });
        card.appendChild(el('div', { style: 'font-weight:600', text: prodPick.label }));
        if (!got.length) { card.appendChild(el('div', { 'class': 'p2h-warn', text: 'None for these dates and types.' })); return; }
        card.appendChild(el('div', { 'class': 'p2h-line' }, [el('span', { text: 'Total' }), el('b', { style: 'font-size:19px;text-align:right', text: amt(q, uom, w) })]));
        function row(a, b, c, head) {
          var st = 'flex:1;text-align:right' + (head ? ';font-weight:600' : '');
          return el('div', { 'class': 'p2h-line' }, [el('div', { style: 'flex:1.4;min-width:0;overflow-wrap:anywhere' + (head ? ';font-weight:600' : '') }, a), el('div', { style: st, text: b }), el('div', { style: st, text: c })]);
        }
        var tbl = el('div', { 'class': 'p2h-card' }, [row(['Date'], 'Quantity', 'Weight', true)]);
        out.appendChild(tbl);
        more(tbl, got, function (g) {
          var o = g.o, u = uoms[g.l.ProductId] || '', memo = o.SystemOrderTypeName === 'CreditMemo';
          var url = BASE + '/' + (memo ? 'CreditMemo' : 'Order') + '/' + o.Id + '/Edit/';
          return row([el('div', { text: histDay(whenMs(o.PickupDeliveryDate)) }),
            el('a', { href: (DEMO ? P2_SITE : '') + url, style: 'font-size:14px;color:#3f7d1c', text: String(o.ReferenceCode || '').trim() }),
            /confirmed/i.test(o.SystemOrderStatusName || '') ? null : el('div', { 'class': 'p2h-note', text: 'Not confirmed yet' })],
          num(g.l.Quantity) + ' ' + (/pound/i.test(u) ? 'lbs' : u), num(g.l.Weight) + ' lbs');
        });
      }
      function drawTypes(rows) {
        var n = {}; (rows || []).forEach(function (o) { n[o._type] = (n[o._type] || 0) + 1; });
        var on = ORDER_TYPES.filter(function (t) { return !hide[t[0]]; });
        sum.textContent = on.length === ORDER_TYPES.length ? 'All types' : on.length ? on.map(function (t) { return t[1]; }).join(', ') : 'None picked';
        checks.innerHTML = '';
        ORDER_TYPES.forEach(function (t) {
          var c = el('input', { type: 'checkbox', style: 'width:22px;height:22px;flex:none;margin:0' });
          c.checked = !hide[t[0]];
          c.addEventListener('change', function () { hide[t[0]] = !c.checked; changed(); });
          checks.appendChild(el('label', { style: 'display:flex;align-items:center;gap:10px;font-weight:400;margin:0;padding:7px 0;cursor:pointer' }, [c, el('span', { text: t[1] + (rows ? ' (' + (n[t[0]] || 0) + ')' : '') })]));
        });
        checks.appendChild(el('div', { 'class': 'p2h-row', style: 'flex-wrap:wrap;margin-top:6px' }, [
          el('button', { type: 'button', 'class': 'p2h-btn small alt', text: 'Warehouse only', onclick: function () { ORDER_TYPES.forEach(function (t) { hide[t[0]] = t[0] !== 'warehouse'; }); changed(); } }),
          el('button', { type: 'button', 'class': 'p2h-btn small alt', text: 'Pick all', onclick: function () { hide = {}; changed(); } })
        ]));
      }
      function changed() { if (orders) show(); else drawTypes(null); }
      drawTypes(null);
      function start(a) {
        var run = ++histRun; cur = a; orders = null; lines = {}; prodPick = null; drawProducts({}); out.innerHTML = '';
        out.appendChild(el('div', { 'class': 'p2h-note', text: 'Loading orders…' }));
        var b = '/Agency/' + a.id;
        Promise.all(['/Order/GetIndexData_OpenOrders', '/Order/GetIndexData_CompletedOrders', '/CreditMemo/GetIndexData_OpenCreditMemoViews', '/CreditMemo/GetIndexData_CompleteCreditMemoViews'].map(function (u) { return gridRows(b + u); })
          .concat(gridRows('/InventoryAdjustment/GetIndexData_Active').catch(function () { return []; }))).then(function (r) {
          if (run !== histRun) return;
          var seen = {};
          orders = r[0].concat(r[1], r[2], r[3]).filter(function (o) { if (seen[o.Id]) return false; seen[o.Id] = 1; return true; })
            .sort(function (x, y) { return byDate(whenMs(x.PickupDeliveryDate), whenMs(y.PickupDeliveryDate)); });
          setTypes(orders, r[4]);
          show();
        }).catch(function (e) { if (run === histRun) errBox(out, e); });
      }
      function show() {
        var run = ++histRun, inDates = orders.filter(function (o) { return range.has(whenMs(o.PickupDeliveryDate)); });
        drawTypes(inDates);
        var rows = inDates.filter(function (o) { return !hide[o._type]; }), hidden = inDates.length - rows.length;
        out.innerHTML = '';
        if (!rows.length) { out.appendChild(el('div', { 'class': 'p2h-warn', text: hidden ? 'Nothing of the types you picked. ' + hidden + ' other(s) are hidden.' : 'No orders found for these dates. Tap “All dates” to see older ones.' })); return; }
        var note = el('div', { 'class': 'p2h-note', text: 'Loading ' + rows.length + ' orders…' });
        out.appendChild(note);
        pool(rows.filter(function (o) { return !lines[o.Id]; }), function (o) {
          if (run !== histRun) return Promise.resolve();
          return gridRows('/Order/' + o.Id + '/OrderDetail/GetIndexData').then(function (l) { lines[o.Id] = l; });
        }, function (d, n) { note.textContent = 'Loading ' + d + ' of ' + n + ' orders…'; })
          .then(function () { if (run === histRun) draw(rows, hidden); }, function (e) { if (run === histRun) errBox(out, e); });
      }
      function status(o) { return (o.SystemOrderTypeName === 'CreditMemo' ? 'Credit memo · ' : '') + (o.SystemOrderStatusName || ''); }
      function draw(rows, hidden) {
        out.innerHTML = '';
        var prod = {}, order = 0, memo = 0, open = 0, lbs = 0, openLbs = 0;
        rows.forEach(function (o) {
          var done = /confirmed/i.test(o.SystemOrderStatusName || '');
          if (o.SystemOrderTypeName === 'CreditMemo') memo++; else { order++; if (!done) open++; }
          lines[o.Id].forEach(function (l) {
            var k = l.ProductRef || '?', w = Number(l.Weight) || 0;
            lbs += w; if (!done) openLbs += w;
            if (!prod[k]) prod[k] = { name: l.ProductName || k, ref: k, q: 0, w: 0, uom: uoms[l.ProductId] || '' };
            prod[k].q += Number(l.Quantity) || 0; prod[k].w += w;
          });
        });
        drawProducts(prod);
        var card = el('div', { 'class': 'p2h-card' });
        card.appendChild(el('h2', { text: cur.label }));
        if (prodPick) { out.appendChild(card); drawOne(rows, card); return; }
        card.appendChild(el('div', { 'class': 'p2h-line' }, [el('span', { text: 'Orders' }), el('b', { text: String(order) })]));
        if (memo) card.appendChild(el('div', { 'class': 'p2h-line' }, [el('span', { text: 'Credit memos (taken off the total)' }), el('b', { text: String(memo) })]));
        card.appendChild(el('div', { 'class': 'p2h-line' }, [el('span', { text: 'Total weight' }), el('b', { style: 'font-size:19px', text: num(lbs) + ' lbs' })]));
        if (open) card.appendChild(el('div', { 'class': 'p2h-note', text: 'This includes ' + open + ' order(s) not confirmed yet (' + num(openLbs) + ' lbs).' }));
        if (hidden) card.appendChild(el('div', { 'class': 'p2h-warn', text: hidden + ' hidden by type, not counted here.' }));
        out.appendChild(card);
        var pc = el('div', { 'class': 'p2h-card' });
        pc.appendChild(el('h2', { text: 'What they got' }));
        Object.keys(prod).map(function (k) { return prod[k]; }).sort(function (x, y) { return y.w - x.w; }).forEach(function (p) {
          pc.appendChild(el('div', { 'class': 'p2h-line' }, [el('span', { text: '(' + p.ref + ') ' + p.name }), el('b', { style: 'text-align:right', text: amt(p.q, p.uom, p.w) })]));
        });
        out.appendChild(pc);
        out.appendChild(el('div', { 'class': 'p2h-note', text: 'Orders, oldest first, by pickup date. Tap one to see what was on it.' }));
        more(out, rows, function (o) {
          var det = el('div', { style: 'display:none' }), w = 0;
          lines[o.Id].forEach(function (l) {
            w += Number(l.Weight) || 0;
            det.appendChild(el('div', { 'class': 'p2h-line' }, [el('span', { text: '(' + l.ProductRef + ') ' + (l.ProductName || '') }), el('b', { style: 'text-align:right', text: amt(Number(l.Quantity) || 0, '', Number(l.Weight) || 0) })]));
          });
          if (!lines[o.Id].length) det.appendChild(el('div', { 'class': 'p2h-note', text: 'Nothing on this order.' }));
          det.appendChild(openBtn(BASE + '/' + (o.SystemOrderTypeName === 'CreditMemo' ? 'CreditMemo' : 'Order') + '/' + o.Id + '/Edit/'));
          return el('div', { 'class': 'p2h-card', style: 'margin:6px 0' }, [
            el('div', { style: 'cursor:pointer', role: 'button', tabindex: '0', onkeydown: function (e) { if (e.key === 'Enter') this.click(); }, onclick: function () { det.style.display = det.style.display === 'none' ? '' : 'none'; } }, [
              el('div', { style: 'display:flex;justify-content:space-between;gap:8px' }, [el('span', { 'class': 'p2h-note', text: histDay(whenMs(o.PickupDeliveryDate)) }), el('b', { text: num(w) + ' lbs' })]),
              el('div', { style: 'font-weight:600', text: String(o.ReferenceCode || '').trim() + ' ▾' }),
              el('div', { 'class': 'p2h-note', text: typeName(o._type) + ' · ' + status(o) + ' · ' + lines[o.Id].length + ' product(s)' })
            ]), det]);
        });
      }
    });
  }

  // ---------- Duplicate check before making a pre-receipt ----------
  function findSimilar() {
    var q = '?filterscount=0&groupscount=0&sortorder=desc&pagenum=0&pagesize=3000&recordstartindex=0&recordendindex=3000';
    var want = new Date(state.date + 'T12:00:00').getTime();
    var name = state.vendor.label.replace(/^\([^)]*\)\s*/, '').toLowerCase();
    function match(r) {
      var same = String(r.ContributorId) === String(state.vendor.id) ||
        (name && (r.ContributorDisp || r.ContributorName || '').toLowerCase().indexOf(name) >= 0);
      if (!same) return false;
      if (state.orderNo && r.SourceReferenceNo && String(r.SourceReferenceNo).trim() === state.orderNo.trim()) return true;
      var m = /Date\((\d+)\)/.exec(r.ExpectedDate || r.DonorInvoiceDate || '');
      return m && Math.abs(Number(m[1]) - want) <= 7 * 864e5;
    }
    return Promise.all([
      getJson(BASE + '/PreReceipt/GetIndexData_Active' + q).then(function (j) { return rowsOf(j).filter(match).map(function (r) { r._kind = 'Pre-receipt'; r._url = BASE + '/PreReceipt/' + r.Id + '/Edit/'; return r; }); }).catch(function () { return []; }),
      getJson(BASE + '/Receipt/GetIndexData_Active' + q).then(function (j) { return rowsOf(j).filter(match).map(function (r) { r._kind = r.IsConfirmed ? 'Received (confirmed)' : 'Received'; r._url = BASE + '/Receipt/' + r.Id + '/Edit/'; return r; }); }).catch(function () { return []; })
    ]).then(function (a) { return a[0].concat(a[1]); });
  }
  function showSimilar(box) {
    box.appendChild(el('div', { 'class': 'p2h-note', text: 'Checking P2 for one that’s already there…' }));
    findSimilar().then(function (hits) {
      box.innerHTML = '';
      if (!hits.length) { box.appendChild(el('div', { 'class': 'p2h-ok', text: 'No match in P2 for this ' + (state.kind === 'Donated' ? 'donor' : 'vendor') + ' near this date.' })); return; }
      box.appendChild(el('div', { 'class': 'p2h-err', text: 'This might already be in P2. Check before making a new one:' }));
      hits.slice(0, 6).forEach(function (r) {
        box.appendChild(el('div', { 'class': 'p2h-card' }, [
          el('div', { style: 'font-weight:600', text: r._kind + ' ' + (r.ReferenceCode || '') }),
          el('div', { text: 'Date ' + p2When(r.ExpectedDate) + (r.SourceReferenceNo ? ' · Order # ' + r.SourceReferenceNo : '') }),
          el('button', { 'class': 'p2h-btn small alt', text: 'Open it in P2', onclick: function () { go(r._url); } })
        ]));
      });
    });
  }

  // ---------- Store pickup report in REFB's layout (read only) ----------
  var RFB = [
    ['800030', 'Beverage Assorted'], ['800040', 'Bakery'], ['800060', 'Mixed Assorted'], ['800065', 'Prepared/Perishable'],
    ['800070', 'Dairy'], ['800075', 'Meat/Fish/Poultry'], ['800080', 'Non-Food'], ['800129', 'Produce Assorted']
  ];
  // Our categories -> REFB's (Karen's mapping).
  function rfbOf(text) {
    var t = String(text || '').toLowerCase();
    if (/80003\d|beverage|drink|juice|soda|water/.test(t)) return '800030';
    if (/non[\s-]*food/.test(t)) return '800080';
    if (/non[\s-]*dairy|frozen|prepared|deli|800065/.test(t)) return '800065';
    if (/non[\s-]*perish|mixed|800060/.test(t)) return '800060';
    if (/bread|cake|pastr|bak|800040/.test(t)) return '800040';
    if (/dairy|egg|milk|cheese|yogurt|800070/.test(t)) return '800070';
    if (/meat|fish|poultry|chicken|beef|pork|800075/.test(t)) return '800075';
    if (/produce|fruit|veg|800129/.test(t)) return '800129';
    return '800060';
  }
  function isPickup(r) { return /^(FOODRESC|AGPCKUP)/i.test(r.ReferenceCode || '') || /pick\s*-?up|rescue/i.test(r.SystemEntryOriginName || ''); }
  function whenMs(v) { var m = /Date\((-?\d+)\)/.exec(v || ''); return m ? Number(m[1]) : NaN; }
  function isoDay(d) { d = new Date(d); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }

  function screenPickupReport() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Store pickup report'));
    wrap.appendChild(el('p', { 'class': 'p2h-note', text: 'Laid out like the REFB agency pickup page. Read only.' }));
    var top = el('div', { 'class': 'p2h-card' }), out = el('div');
    wrap.appendChild(top);
    wrap.appendChild(el('button', { 'class': 'p2h-btn small alt', text: '\u2190 Back', onclick: screenLookup }));
    wrap.appendChild(out);
    top.appendChild(el('div', { 'class': 'p2h-note', text: 'Loading pickups from P2\u2026' }));
    var q = '?filterscount=0&groupscount=0&sortorder=asc&pagenum=0&pagesize=5000&recordstartindex=0&recordendindex=5000';
    Promise.all([
      getJson(BASE + '/Receipt/GetIndexData_Active' + q).then(rowsOf),
      getJson(BASE + '/Receipt/GetIndexData_Inactive' + q).then(rowsOf).catch(function () { return []; })
    ]).then(function (a) {
      var seen = {}, pick = a[0].concat(a[1]).filter(function (r) { if (seen[r.Id] || !isPickup(r)) return false; seen[r.Id] = 1; return true; });
      top.innerHTML = '';
      var mon = new Date(); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
      var from = el('input', { type: 'date', value: isoDay(mon) }), to = el('input', { type: 'date', value: isoDay(new Date(mon.getTime() + 6 * 864e5)) });
      var agSel = el('select', { 'class': 'p2h-sel' }), stSel = el('select', { 'class': 'p2h-sel' });
      var ags = {}, sts = {};
      pick.forEach(function (r) { ags[agencyOf(r)] = 1; sts[r.ContributorDisp || r.ContributorName || '?'] = 1; });
      agSel.appendChild(el('option', { value: '', text: 'Any agency' }));
      Object.keys(ags).sort().forEach(function (x) { agSel.appendChild(el('option', { value: x, text: x })); });
      stSel.appendChild(el('option', { value: '', text: 'Any store' }));
      Object.keys(sts).sort().forEach(function (x) { stSel.appendChild(el('option', { value: x, text: x })); });
      top.appendChild(el('div', { 'class': 'p2h-two' }, [el('div', {}, [el('label', { text: 'From' }), from]), el('div', {}, [el('label', { text: 'To' }), to])]));
      top.appendChild(el('label', { text: 'Agency' })); top.appendChild(agSel);
      top.appendChild(el('label', { text: 'Store' })); top.appendChild(stSel);
      top.appendChild(el('button', { 'class': 'p2h-btn', text: 'Show pickups', onclick: function () {
        var f = from.value ? new Date(from.value + 'T00:00:00').getTime() : -Infinity;
        var t = to.value ? new Date(to.value + 'T23:59:59').getTime() : Infinity;
        var rows = pick.filter(function (r) {
          var w = whenMs(r.ExpectedDate || r.DonorInvoiceDate);
          return (isNaN(w) || (w >= f && w <= t)) && (!agSel.value || agencyOf(r) === agSel.value) &&
            (!stSel.value || (r.ContributorDisp || r.ContributorName || '?') === stSel.value);
        }).sort(function (x, y) { return whenMs(x.ExpectedDate) - whenMs(y.ExpectedDate); });
        showPickups(out, rows);
      } }));
    }).catch(function (e) { top.innerHTML = ''; top.appendChild(el('div', { 'class': 'p2h-err', text: 'Could not load pickups: ' + e.message })); });
  }
  function agencyOf(r) { return r.AgencyDisp || (/^AGPCKUP/i.test(r.ReferenceCode || '') ? 'Agency (unknown)' : 'Our own stores'); }

  function showPickups(out, rows) {
    out.innerHTML = '';
    if (!rows.length) { out.appendChild(el('div', { 'class': 'p2h-warn', text: 'No pickups match.' })); return; }
    if (rows.length > 60) { out.appendChild(el('div', { 'class': 'p2h-warn', text: rows.length + ' pickups. Showing the first 60. Narrow the dates, agency or store.' })); rows = rows.slice(0, 60); }
    var tot = {}; RFB.forEach(function (c) { tot[c[0]] = 0; });
    var totCard = el('div', { 'class': 'p2h-card' });
    out.appendChild(totCard);
    var note = el('div', { 'class': 'p2h-note', text: 'Loading ' + rows.length + ' pickup(s)\u2026' });
    out.appendChild(note);
    var cards = rows.map(function (r) { var c = el('div', { 'class': 'p2h-card' }); out.appendChild(c); return c; });
    var i = 0;
    function next() {
      if (i >= rows.length) { note.remove(); drawTotals(); return; }
      var r = rows[i], card = cards[i]; i++;
      getJson(BASE + '/Receipt/' + r.Id + '/ReceiptDetail/GetIndexData?filterscount=0&groupscount=0&sortorder=asc&pagenum=0&pagesize=200&recordstartindex=0&recordendindex=200')
        .then(function (j) { drawPickup(card, r, rowsOf(j)); }, function () { drawPickup(card, r, null); }).then(next);
    }
    function drawPickup(card, r, lines) {
      var w = {}, tmp = {};
      RFB.forEach(function (c) { w[c[0]] = 0; tmp[c[0]] = []; });
      (lines || []).forEach(function (l) {
        var k = rfbOf((l.ProductRef || '') + ' ' + (l.ProductName || l.ProductDisp || ''));
        var lb = Number(l.ReceivedWeight || l.RequestedWeight || l.ReceivedQuantity || l.RequestedQuantity) || 0;
        w[k] += lb; tot[k] += lb;
        var t = l.Temperature != null ? l.Temperature : l.FoodTemperature;
        if (t != null && t !== '' && tmp[k].indexOf(String(t)) < 0) tmp[k].push(String(t));
      });
      card.appendChild(el('h2', { text: (r.ContributorDisp || r.ContributorName || '?') }));
      card.appendChild(el('div', { 'class': 'p2h-note', text: p2When(r.ExpectedDate) + ' \u00b7 ' + agencyOf(r) + ' \u00b7 ' + (r.ReferenceCode || '') }));
      if (!lines) card.appendChild(el('div', { 'class': 'p2h-err', text: 'Could not read the items for this pickup.' }));
      card.appendChild(rfbTable(w, tmp));
    }
    function drawTotals() {
      totCard.appendChild(el('h2', { text: 'Totals for these ' + rows.length + ' pickup(s)' }));
      totCard.appendChild(rfbTable(tot, null));
    }
    next();
  }
  function rfbTable(w, tmp) {
    var tbl = el('table', { style: 'width:100%;border-collapse:collapse;font-size:15px' });
    tbl.appendChild(el('tr', {}, [el('th', { text: 'Category', style: 'text-align:left' }), el('th', { text: 'Weight', style: 'text-align:right' })].concat(tmp ? [el('th', { text: 'Temp', style: 'text-align:right' })] : [])));
    var sum = 0;
    RFB.forEach(function (c) {
      var v = Math.round(w[c[0]] || 0); sum += v;
      tbl.appendChild(el('tr', { style: 'border-top:1px solid #e3e8e0' }, [
        el('td', { text: '(' + c[0] + ') ' + c[1] }),
        el('td', { text: v ? v.toLocaleString() : '', style: 'text-align:right' })
      ].concat(tmp ? [el('td', { text: tmp[c[0]].join(', '), style: 'text-align:right' })] : [])));
    });
    tbl.appendChild(el('tr', { style: 'border-top:2px solid #b9c4b5;font-weight:600' }, [el('td', { text: 'Total' }), el('td', { text: sum.toLocaleString(), style: 'text-align:right' })].concat(tmp ? [el('td')] : [])));
    return tbl;
  }

  function screenForm() {
    wrap.innerHTML = '';
    wrap.appendChild(header('New pre-receipt'));

    // Vendor + order info
    var card = el('div', { 'class': 'p2h-card' });
    card.appendChild(el('h2', { text: '1. Order' }));
    var who = state.kind === 'Donated' ? 'donor' : 'vendor';
    card.appendChild(el('label', { text: 'Is this a purchase or a donation?' }));
    card.appendChild(el('div', { 'class': 'p2h-two' }, ['Purchased', 'Donated'].map(function (k) {
      return el('div', {}, [el('button', { type: 'button', 'class': 'p2h-btn small' + (state.kind === k ? '' : ' alt'), style: 'width:100%',
        text: k === 'Purchased' ? 'Purchase' : 'Donation', onclick: function () {
          if (state.kind !== k) { state.kind = k; state.vendor = null; screenForm(); }
        } })]);
    })));
    card.appendChild(el('label', { text: who === 'donor' ? 'Donor' : 'Vendor' }));
    var vp = picker('Type or say the ' + who, function () { return state.kind === 'Donated' ? donors : vendors; }, function (v) { state.vendor = v; });
    if (state.vendor) vp.set(state.vendor.label);
    card.appendChild(vp);

    card.appendChild(el('label', { text: 'Date (used for invoice date and expected date)' }));
    var dateIn = el('input', { type: 'date', value: state.date });
    dateIn.addEventListener('change', function () { state.date = dateIn.value; });
    card.appendChild(dateIn);

    card.appendChild(el('label', { text: 'Vendor order number (optional)' }));
    var ordIn = el('input', { type: 'text', value: state.orderNo, inputmode: 'text' });
    ordIn.addEventListener('input', function () { state.orderNo = ordIn.value; });
    card.appendChild(el('div', { 'class': 'p2h-row' }, [ordIn, micFor(ordIn)]));

    card.appendChild(el('label', { text: 'Note (optional)' }));
    var cIn = el('textarea', { rows: '2' }); cIn.value = state.comment;
    cIn.addEventListener('input', function () { state.comment = cIn.value; });
    card.appendChild(el('div', { 'class': 'p2h-row' }, [cIn, micFor(cIn)]));
    wrap.appendChild(card);

    // Line items
    var lc = el('div', { 'class': 'p2h-card' });
    lc.appendChild(el('h2', { text: '2. Items' }));
    var linesBox = el('div');
    function drawLines() {
      linesBox.innerHTML = '';
      if (!state.lines.length) linesBox.appendChild(el('p', { 'class': 'p2h-note', text: 'No items yet.' }));
      state.lines.forEach(function (ln, i) {
        linesBox.appendChild(el('div', { 'class': 'p2h-line' }, [
          el('div', {}, [el('div', { text: ln.product.label }),
            el('div', { 'class': 'p2h-note', text: ln.qty + ' × ' + (ln.cost === '' ? 'no cost' : money(ln.cost)) + ' · ' + ln.pallets + ' pallet(s)' + packText(ln, ' · ') })]),
          el('button', { 'class': 'p2h-btn alt small', text: 'Remove', onclick: function () { state.lines.splice(i, 1); drawLines(); } })
        ]));
      });
    }
    drawLines();
    lc.appendChild(linesBox);

    var add = el('div', { 'class': 'p2h-card', style: 'background:#f7faf5' });
    var funds = fundingList();
    if (funds.length) {
      add.appendChild(el('label', { text: 'Funding (shortens the product list)' }));
      var fs = el('select', { 'class': 'p2h-sel' }, [el('option', { value: '', text: 'All products' })].concat(funds.map(function (f) {
        var o = el('option', { value: f, text: f }); if (f === state.funding) o.selected = true; return o;
      })));
      fs.addEventListener('change', function () { state.funding = fs.value; pp.set(''); });
      add.appendChild(fs);
    }
    add.appendChild(el('label', { text: 'Product' }));
    var chosenProduct = null;
    var pp = picker('Type or say the product', function () {
      return state.funding ? products.filter(function (p) { return p.cat === state.funding; }) : products;
    }, function (p) { chosenProduct = p; });
    add.appendChild(pp);
    var qty = el('input', { type: 'number', inputmode: 'decimal', min: '0', step: 'any' });
    var cost = el('input', { type: 'number', inputmode: 'decimal', min: '0', step: 'any', placeholder: 'leave blank if unknown' });
    var pal = el('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', value: '1' });
    add.appendChild(el('div', { 'class': 'p2h-two' }, [
      el('div', {}, [el('label', { text: 'Quantity' }), qty]),
      el('div', {}, [el('label', { text: 'Cost each unit $' }), cost])
    ]));
    var perCase = el('input', { type: 'number', inputmode: 'numeric', min: '0', step: '1', placeholder: 'e.g. 12' });
    var oz = el('input', { type: 'number', inputmode: 'decimal', min: '0', step: 'any', placeholder: 'e.g. 16' });
    var caseNote = el('div', { 'class': 'p2h-note' });
    function caseCalc() {
      var n = parseFloat(perCase.value), o = parseFloat(oz.value);
      caseNote.textContent = (n > 0 && o > 0) ? 'That is ' + round5(n * o / 16) + ' lb per case.' : '';
    }
    perCase.addEventListener('input', caseCalc); oz.addEventListener('input', caseCalc);
    add.appendChild(el('div', { 'class': 'p2h-two' }, [
      el('div', {}, [el('label', { text: 'Items per case' }), perCase]),
      el('div', {}, [el('label', { text: 'Each item weighs (oz)' }), oz])
    ]));
    add.appendChild(caseNote);
    add.appendChild(el('label', { text: 'Pallets' })); add.appendChild(pal);
    var addMsg = el('div');
    if (SR) {
      add.appendChild(el('p', { 'class': 'p2h-note', text: 'Or tap the mic and say it all, like “green beans 40 at 12.50”.' }));
      var allMic = micFor(null, function (t) {
        var s = parseSpokenLine(t);
        pp.set(s.words);
        if (s.qty != null) qty.value = s.qty;
        if (s.cost != null) cost.value = s.cost;
        addMsg.innerHTML = ''; addMsg.appendChild(el('div', { 'class': 'p2h-note', text: 'Heard: “' + t + '”. Pick the product from the list.' }));
      });
      allMic.textContent = '🎤 Say the whole item'; allMic.style.width = '100%';
      add.appendChild(allMic);
    }
    add.appendChild(addMsg);
    add.appendChild(el('button', { 'class': 'p2h-btn', text: 'Add item', onclick: function () {
      addMsg.innerHTML = '';
      if (!chosenProduct) pp.nudge();
      var q = parseFloat(qty.value), c = cost.value === '' ? '' : parseFloat(cost.value), p = parseInt(pal.value, 10) || 1;
      var err = !chosenProduct ? 'Pick a product from the list.' : !(q > 0) ? 'Enter a quantity.' : (c !== '' && !(c >= 0)) ? 'Cost must be a number.' : '';
      if (!err && state.lines.some(function (l) { return l.product.id === chosenProduct.id; }))
        err = 'That product is already on this pre-receipt. P2 allows it only once. Remove it and add one line with the total.';
      if (err) { addMsg.appendChild(el('div', { 'class': 'p2h-err', text: err })); return; }
      var n = parseFloat(perCase.value), o = parseFloat(oz.value);
      var line = { product: chosenProduct, qty: q, cost: c, pallets: p, perCase: n > 0 ? n : null, oz: o > 0 ? o : null };
      // Does what they typed match how this product is set up in P2?
      var dbW = unitWeightCache[chosenProduct.id], uom = (chosenProduct.uom || '').toLowerCase(), typedW = null;
      if (line.oz && uom === 'each') typedW = line.oz / 16;
      else if (line.oz && line.perCase && uom === 'case') typedW = line.perCase * line.oz / 16;
      if (typedW && dbW && Math.abs(typedW - dbW) / dbW > 0.05) {
        var unit = uom === 'each' ? 'each item' : 'a case';
        var box = el('div', { 'class': 'p2h-warn' });
        box.appendChild(el('div', { text: 'This doesn\u2019t match P2. In P2, ' + unit + ' of ' + chosenProduct.label.split('  ·  ')[0] +
          ' weighs ' + round5(dbW) + ' lb' + (chosenProduct.pack ? ' (' + chosenProduct.pack + ')' : '') + '. You entered ' + round5(typedW) + ' lb.' }));
        box.appendChild(el('div', { text: 'Pick one:', style: 'margin-top:6px;font-weight:600' }));
        box.appendChild(el('button', { type: 'button', 'class': 'p2h-btn', text: 'Use P2\u2019s weight (' + round5(dbW) + ' lb)', onclick: function () {
          line.perCase = null; line.oz = null; finish(line);
        } }));
        box.appendChild(el('button', { type: 'button', 'class': 'p2h-btn alt', text: 'It\u2019s a different item. Don\u2019t add it.', onclick: function () {
          addMsg.innerHTML = '';
          addMsg.appendChild(el('div', { 'class': 'p2h-err', text: 'Not added. Someone needs to make a new product in P2 for this size. Then add it here.' }));
        } }));
        addMsg.appendChild(box);
        return;
      }
      finish(line);
    } }));
    function finish(line) {
      addMsg.innerHTML = '';
      state.lines.push(line);
      pp.set(''); chosenProduct = null; qty.value = ''; cost.value = ''; pal.value = '1'; perCase.value = ''; oz.value = ''; caseCalc();
      drawLines();
    }

    lc.appendChild(add);
    wrap.appendChild(lc);

    var msg = el('div');
    wrap.appendChild(msg);
    wrap.appendChild(el('button', { 'class': 'p2h-btn', text: 'Review', onclick: function () {
      msg.innerHTML = '';
      if (!state.vendor && vp.nudge()) { /* auto-picked */ }
      if (!state.vendor) { msg.appendChild(el('div', { 'class': 'p2h-err', text: 'Pick the ' + (state.kind === 'Donated' ? 'donor' : 'vendor') + '. I moved you up to it.' })); return; }
      var e = !state.vendor ? 'Pick a vendor from the list.' : !state.date ? 'Pick a date.' : !state.lines.length ? 'Add at least one item.' : '';
      if (e) { msg.appendChild(el('div', { 'class': 'p2h-err', text: e })); return; }
      screenReview();
    } }));
    wrap.appendChild(el('button', { 'class': 'p2h-btn alt', text: 'Back', onclick: screenHome }));
  }

  function screenReview() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Check before sending'));
    var c = el('div', { 'class': 'p2h-card' });
    c.appendChild(el('div', {}, [el('b', { text: (state.kind === 'Donated' ? 'Donor: ' : 'Vendor: ') }), state.vendor.label]));
    c.appendChild(el('div', {}, [el('b', { text: 'Date: ' }), p2Date(state.date).split(' ')[0]]));
    if (state.orderNo) c.appendChild(el('div', {}, [el('b', { text: 'Order #: ' }), state.orderNo]));
    if (state.comment) c.appendChild(el('div', {}, [el('b', { text: 'Note: ' }), state.comment]));
    var total = 0, missing = 0;
    state.lines.forEach(function (l) {
      if (l.cost === '') missing++; else total += l.qty * l.cost;
      c.appendChild(el('div', { 'class': 'p2h-line' }, [
        el('div', { text: l.product.label + packText(l, ' · ') }),
        el('div', { text: l.qty + ' × ' + (l.cost === '' ? '?' : money(l.cost)) })
      ]));
    });
    c.appendChild(el('div', { 'class': 'p2h-line' }, [el('b', { text: 'Total' }), el('b', { text: money(total) })]));
    wrap.appendChild(c);
    if (missing) wrap.appendChild(el('div', { 'class': 'p2h-warn', text: missing + ' item(s) have no cost. They will be marked “PRICE NEEDED”.' }));
    var simBox = el('div');
    wrap.appendChild(simBox);
    showSimilar(simBox);
    wrap.appendChild(el('div', { 'class': 'p2h-warn', text: 'This makes an UNCONFIRMED pre-receipt in P2. Nothing is confirmed or received.' }));
    var go = el('button', { 'class': 'p2h-btn', text: DEMO ? 'Try it (preview saves nothing)' : 'Create pre-receipt in P2' });
    go.addEventListener('click', function () { go.disabled = true; screenSend(); });
    wrap.appendChild(go);
    wrap.appendChild(el('button', { 'class': 'p2h-btn alt', text: 'Go back and change', onclick: screenForm }));
  }

  function screenSend() {
    wrap.innerHTML = '';
    wrap.appendChild(header('Sending to P2'));
    var log = el('div', { 'class': 'p2h-card p2h-log' });
    wrap.appendChild(log);
    function say(t, cls) { log.appendChild(el('div', { 'class': cls || '', text: t })); }
    var newId = null, failed = [];

    var priceNeeded = state.lines.some(function (l) { return l.cost === ''; });
    var packs = state.lines.filter(function (l) { return l.perCase || l.oz; }).map(function (l) {
      return l.product.label.replace(/^\(([^)]*)\).*/, '$1') + ' ' + packText(l, '').trim();
    }).join('; ');
    var comment = [state.comment, packs ? 'Packs: ' + packs + '.' : '', priceNeeded ? 'PRICE NEEDED - add cost before confirming.' : '', 'Entered with P2 Helper.']
      .filter(Boolean).join(' ');

    say('Creating the pre-receipt header…');
    var ownerPath = (state.kind === 'Donated' ? '/FoodDonor/' : '/Vendor/') + state.vendor.id + '/PreReceipt/Add';
    getHtml(BASE + ownerPath).then(function (h) {
      var d = parse(h), form = d.querySelector('form[method="post"]') || d.forms[0];
      if (!form || !form.querySelector('[name="ContributorId"]')) throw new Error('P2 did not show the new pre-receipt form.');
      var f = formFields(form);
      setField(f, 'SourceReferenceNo', state.orderNo);
      if (state.kind === 'Purchased') {
        setField(f, 'OriginationId', '3');    // Purchased
        setField(f, 'DonationTypeId', '');    // vendors sometimes default to Locally Donated
      } // Donations keep the donor's own defaults from P2.
      setField(f, 'DonorInvoiceDate', p2Date(state.date));
      setField(f, 'ExpectedDate', p2Date(state.date));
      setField(f, 'Comment', comment);
      setField(f, 'Approved', 'False');       // never approve
      var action = form.getAttribute('action') || (BASE + ownerPath);
      return postForm(new URL(action, location.href).href, f);
    }).then(function (r) {
      var m = (r.url || '').match(/PreReceipt\/(\d+)\//) || r.text.match(/\/primarius\/PreReceipt\/(\d+)\/Edit/) || r.text.match(/"Id"\s*:\s*(\d+)/);
      if (!r.ok || !m || m[1] === '0') {
        var d = parse(r.text), errs = Array.prototype.map.call(d.querySelectorAll('.validation-summary-errors li, .field-validation-error'), function (x) { return x.textContent.trim(); }).filter(Boolean);
        throw new Error('P2 did not save the header. ' + (errs.join(' ') || ('Status ' + r.status)));
      }
      newId = m[1];
      say('Header saved.', 'p2h-ok');
      // Add lines one at a time.
      return state.lines.reduce(function (p, ln, i) {
        return p.then(function () { return addLine(newId, ln, i); });
      }, Promise.resolve());
    }).then(function () {
      return verify(newId);
    }).catch(function (e) {
      say(e.message, 'p2h-err');
      if (newId) say('The header was made. Check it in P2 before doing anything else.', 'p2h-warn');
    }).then(function () {
      if (newId && !DEMO) {
        wrap.appendChild(el('a', { 'class': 'p2h-btn', style: 'text-align:center;text-decoration:none', href: BASE + '/PreReceipt/' + newId + '/Edit/', text: 'Open it in P2 to check' }));
      }
      wrap.appendChild(el('button', { 'class': 'p2h-btn alt', text: 'Start another', onclick: function () {
        state = { kind: 'Purchased', vendor: null, date: today(), orderNo: '', comment: '', funding: '', lines: [] }; screenForm();
      } }));
    });

    function addLine(id, ln, i) {
      say('Adding ' + (i + 1) + ' of ' + state.lines.length + ': ' + ln.product.label + '…');
      return Promise.all([getHtml(BASE + '/PreReceipt/' + id + '/PreReceiptDetail/Add'), unitWeight(ln.product.id)]).then(function (res) {
        var d = parse(res[0]), w = res[1], form = d.querySelector('form') ;
        if (!form) throw new Error('P2 did not show the line item form.');
        var f = formFields(form);
        setField(f, 'ProductId', ln.product.id);
        var fa = d.getElementById('FaProductCategoryId');
        if (fa && state.kind === 'Purchased') { // donations keep P2's own default
          var purch = Array.prototype.filter.call(fa.options, function (o) { return /purchased/i.test(o.text); })[0];
          if (purch) setField(f, 'FaProductCategoryId', purch.value);
        }
        setField(f, 'RequestedQuantity', ln.qty);
        var given = (ln.perCase && ln.oz) ? ln.perCase * ln.oz / 16 : 0;
        if (!w && given) w = given;
        else if (w && given && Math.abs(w - given) / given > 0.1)
          say('Check ' + ln.product.label + ': P2 says ' + round5(w) + ' lb each, but the case details work out to ' + round5(given) + ' lb. I used P2\u2019s weight.', 'p2h-warn');
        setField(f, 'RequestedWeight', round5(ln.qty * w));
        setField(f, 'Pallets', ln.pallets);
        if (ln.cost !== '') {
          setField(f, 'InboundCost', round5(ln.cost));
          setField(f, 'OutboundPrice', round5(ln.cost));
        }
        var action = form.getAttribute('action') || (BASE + '/PreReceipt/' + id + '/PreReceiptDetail/Add');
        return postForm(new URL(action, location.href).href, f).then(function (r) {
          var dd = parse(r.text);
          var errs = Array.prototype.map.call(dd.querySelectorAll('.validation-summary-errors li, .field-validation-error'), function (x) { return x.textContent.trim(); }).filter(Boolean);
          if (!r.ok || errs.length || /"Success"\s*:\s*false/i.test(r.text)) {
            failed.push(ln.product.label);
            say('Could not add ' + ln.product.label + '. ' + (errs.join(' ') || ('Status ' + r.status)), 'p2h-err');
          } else if (!w) {
            say('Added, but P2 has no unit weight for this product. Check the weight in P2.', 'p2h-warn');
          }
        });
      });
    }

    function verify(id) {
      return getJson(BASE + '/PreReceipt/' + id + '/PreReceiptDetail/GetIndexData?filterscount=0&groupscount=0&sortorder=asc&pagenum=0&pagesize=200&recordstartindex=0&recordendindex=200')
        .then(function (j) {
          var n = rowsOf(j).length;
          var want = state.lines.length - failed.length;
          if (n === state.lines.length) say('Done. All ' + n + ' items are on the pre-receipt.', 'p2h-ok');
          else say('P2 shows ' + n + ' item(s); expected ' + want + '. Please check in P2.', 'p2h-warn');
        }).catch(function () { say('Saved. I could not double-check the item count, so please check in P2.', 'p2h-warn'); })
        .then(function () {
          if (DEMO) say('PREVIEW: nothing was saved in P2. To make a real one, open P2 and tap the green P2 Helper button.', 'p2h-err');
          else say('Nothing was confirmed. A person must check it and finish in P2.', 'p2h-note');
        });
    }
  }

  var launcher = null, loaded = false;
  if (LAUNCHER) {
    launcher = el('button', { id: 'p2h-launch', text: 'P2 Helper (beta)', onclick: function () {
      launcher.style.display = 'none'; root.style.display = 'block';
      if (!loaded) { loaded = true; screenLoading(); }
    } });
    launcher.setAttribute('style', 'position:fixed;right:14px;bottom:14px;z-index:2147482999;background:#5a9e2f;color:#fff;border:0;border-radius:30px;padding:14px 20px;font:600 18px system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.3)');
    document.body.appendChild(launcher);
  } else {
    screenLoading();
  }
})();
