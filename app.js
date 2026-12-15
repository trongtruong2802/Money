import {accountBalances,reconcile,backupStatus,daily,habits,parseMoney,billsFor,initial,uid,today,month,balances,validate,changeTransaction,closePreview,closeMonth,autoClose,report} from './core.js';
import {previewStatement,importStatement,normalized} from './statements.js';
import {read,save} from './db.js';
let displayedDate=today();
let state, page='overview', selectedMonth=month(), filter={q:'',type:'',category:'',fund:'',account:''}, deferredInstall;
const $=s=>document.querySelector(s), money=n=>new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(n), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={overview:'▦',funds:'◫',flow:'⇄',reports:'◷',settings:'⚙'};
const names={overview:'Tổng quan',funds:'Quỹ của bạn',flow:'Dòng tiền',reports:'Báo cáo',settings:'Cài đặt'};
const fundName=id=>id==='general'?'Tiền chung':state.funds.find(f=>f.id===id)?.name||'Quỹ';
const catName=id=>state.categories.find(c=>c.id===id)?.name||'Chuyển tiền';
function toast(s){if($('#modal').open){let notice=$('#modal-notice');if(!notice){notice=document.createElement('p');notice.id='modal-notice';notice.className='error';notice.setAttribute('role','status');$('#modal').append(notice)}notice.textContent=s;}$('#toast').textContent=s;$('#toast').classList.add('show');setTimeout(()=>$('#toast').classList.remove('show'),4500)}
let saving=false;
async function commit(n){if(saving)throw Error('Đang lưu, vui lòng chờ.');saving=true;try{state=await save(n);render()}finally{saving=false}}
function modal(title,body){$('#modal').innerHTML=`<header><h2>${title}</h2><button class="icon-button" data-action="dismiss" aria-label="Đóng">✕</button></header>${body}`;if(!$('#modal').open)$('#modal').showModal()}
function confirmDialog(title,body,action,label='Xác nhận'){modal(title,`<p>${body}</p><div class="actions"><button data-action="dismiss" class="secondary">Hủy</button><button id="confirm" class="primary">${label}</button></div>`);$('#confirm').onclick=async()=>{try{await action();$('#modal').close();toast('Đã hoàn tất.')}catch(e){toast(e.message)}}}
const options=(items,val)=>items.map(x=>`<option value="${esc(x.id)}" ${x.id===val?'selected':''}>${esc(x.name)}</option>`).join('');
function txList(ts){return ts.length?`<div class="transactions">${ts.map(t=>`<button class="tx" data-action="detail" data-id="${t.id}"><span class="tx-icon ${t.type}">${t.type==='income'?'＋':['transfer','account_transfer','adjustment'].includes(t.type)?'⇄':'−'}</span><span class="tx-text"><strong>${esc(t.note||transactionLabel(t))}</strong><small>${esc(transactionSource(t))} · ${t.date.split('-').reverse().join('/')}</small></span><span class="tx-amount ${t.type}">${t.type==='income'?'+':t.type==='expense'?'−':''}${money(t.amount)}</span><span class="chevron">›</span></button>`).join('')}</div>`:`<div class="empty"><span>◎</span><h3>Chưa có giao dịch</h3><p>Mỗi khoản tiền đều có câu chuyện.<br>Bắt đầu bằng khoản thu nhập đầu tiên của bạn.</p><button class="secondary" data-action="add">Thêm giao dịch</button></div>`}
const sorted=ts=>[...ts].sort((a,b)=>b.date.localeCompare(a.date)||b.order-a.order);
function fundCard(f,b){return `<button class="fund-card" data-action="fund-detail" data-id="${f.id}"><span class="fund-icon" style="background:${f.color}20;color:${f.color}">${esc(f.icon)}</span><span class="fund-arrow">↗</span><h3>${esc(f.name)}</h3><strong>${money(b[f.id])}</strong><small>${f.archived?'Đã lưu trữ':f.target?'Tiết kiệm · '+Math.floor(b[f.id]*100/f.target)+'%':'Số dư khả dụng'}</small></button>`}
function render(){displayedDate=today();const b=balances(state),r=report(state,selectedMonth),total=Object.values(b).reduce((a,v)=>a+v,0),active=state.funds.filter(f=>!f.archived);$('#app').innerHTML=`<aside><a class="brand" href="#" data-action="home"><span class="brand-icon">◫</span> ví an<span class="brand-dot">.</span></a><p class="brand-caption">AN TÂM MỖI NGÀY</p><nav>${Object.keys(names).map(k=>`<button data-page="${k}" class="${page===k?'active':''}"><span>${icons[k]}</span>${names[k]}</button>`).join('')}</nav><div class="local-note"><span>◉</span><strong>Tiền của bạn. Dữ liệu của bạn.</strong><p>Lưu riêng trên thiết bị.<br>Luôn sẵn sàng khi offline.</p></div><div class="profile"><span>A</span><div>Không gian cá nhân<small>Không cần tài khoản</small></div></div></aside><main><div class="topbar"><span>KHÔNG GIAN CÁ NHÂN</span><span class="status">${navigator.onLine?'Lưu trên thiết bị':'Đang ngoại tuyến'} <i></i></span></div><header class="page-heading"><div><h1>${names[page]}</h1><p>${{overview:'Hiểu dòng tiền, an tâm với mỗi lựa chọn.',funds:'Dành riêng một khoản cho những điều quan trọng.',flow:'Từng khoản thu chi, rõ ràng trong tầm tay.',reports:'Nhìn lại tháng qua, chủ động tháng tới.',settings:'Một không gian tài chính theo cách của bạn.'}[page]}</p></div><button class="primary add-top" data-action="add">＋ Thêm giao dịch</button></header><div id="content"></div><footer>Ví An <span>·</span> Chậm một chút, vững vàng hơn mỗi ngày.</footer></main><button class="mobile-add" data-action="add" aria-label="Thêm giao dịch">＋</button>`;
let html='';
if(page==='overview')html=`<section class="summary-grid"><div class="balance-card"><div class="eyebrow">TIỀN CHUNG <span>◫</span></div><div class="big-number">${money(b.general)}</div><p>Sẵn sàng cho những kế hoạch của bạn</p><div class="balance-bottom"><span>Tổng tiền đang theo dõi<strong>${money(total)}</strong></span><button data-action="transfer">⇄ Chuyển vào quỹ</button></div></div><div class="month-card"><div class="section-head"><h3>Tháng này</h3><span>${month().split('-').reverse().join('/')}</span></div><div class="metric"><span class="metric-icon income">↙</span><span>Thu nhập<strong>${money(report(state,month()).income)}</strong></span></div><div class="metric"><span class="metric-icon expense">↗</span><span>Chi tiêu<strong>${money(report(state,month()).expense)}</strong></span></div><div class="net">Chênh lệch thu chi <strong>${money(report(state,month()).income-report(state,month()).expense)}</strong></div></div></section>${backupBanner()}${accountSummary()}${overviewTools()}<section><div class="section-head"><h2>Quỹ của bạn <span class="count">${active.length}</span></h2><button class="text-button" data-page="funds">Xem tất cả</button></div><div class="fund-grid">${active.slice(0,3).map(f=>fundCard(f,b)).join('')}<button class="new-fund" data-action="fund"><span>＋</span><strong>Tạo quỹ mới</strong><small>Một khoản riêng, một mục tiêu mới</small></button></div></section><section class="panel"><div class="section-head"><h2>Giao dịch gần đây</h2><button class="text-button" data-page="flow">Xem tất cả</button></div>${txList(sorted(state.transactions).slice(0,5))}</section><div class="tip"><span>✧</span><div><strong>Một thói quen nhỏ, một thay đổi lớn</strong><p>Ghi lại chi tiêu mỗi ngày để luôn biết tiền của bạn đang đi đâu.</p></div></div>`;
if(page==='funds')html=`<div class="inline plan-links"><button class="secondary" data-action="bills">Khoản cố định</button><button class="secondary" data-action="goals">Mục tiêu tiết kiệm</button></div><div class="section-head"><h2>${active.length} quỹ đang sử dụng</h2><button class="primary" data-action="fund">＋ Tạo quỹ</button></div><div class="fund-grid">${state.funds.map(f=>fundCard(f,b)).join('')||'<p class="muted">Tạo quỹ Ăn trưa, Đi chơi hoặc mục tiêu của riêng bạn.</p>'}</div><section class="panel closing"><h2>Chốt tháng, khởi đầu mới</h2><p>Chuyển số dư quỹ chi tiêu về tiền chung. Mục tiêu tiết kiệm được giữ lại. Tổng tiền không thay đổi và không tính vào thu chi.</p><div class="inline"><input type="month" id="close-month" value="${selectedMonth}" max="${month()}" aria-label="Tháng chốt"><button class="secondary" data-action="close-preview">Xem trước chốt tháng</button></div><p class="muted">Tháng đã chốt được khóa chỉnh sửa. Chốt tháng cũ có thể bị từ chối nếu làm thiếu tiền cho giao dịch sau đó.</p><h3>Lịch sử chốt</h3>${state.closings.length?state.closings.map(c=>`<details><summary>Tháng ${esc(c.month)} · ${money(c.items.reduce((a,i)=>a+i.amount,0))}</summary><p>${new Date(c.createdAt).toLocaleString('vi-VN')}</p>${c.items.map(i=>`<p>${esc(fundName(i.fundId))}: ${money(i.amount)}</p>`).join('')||'<p>Không có số dư quỹ để chuyển.</p>'}</details>`).join(''):'<p class="muted">Chưa chốt tháng nào.</p>'}</section>`;
if(page==='flow')html=`<section class="panel"><button class="secondary" data-money="statement">Nhập sao kê Excel / CSV</button><div class="filters"><input id="search" type="search" placeholder="Tìm ghi chú, danh mục, quỹ…" value="${esc(filter.q)}" aria-label="Tìm giao dịch"><input id="filter-month" type="month" value="${selectedMonth}" aria-label="Lọc tháng"><select id="filter-type" aria-label="Loại giao dịch">${options([{id:'',name:'Tất cả loại'},{id:'income',name:'Thu nhập'},{id:'expense',name:'Chi tiêu'},{id:'transfer',name:'Chuyển quỹ'},{id:'account_transfer',name:'Chuyển tài khoản'},{id:'adjustment',name:'Điều chỉnh số dư'}],filter.type)}</select><select id="filter-category" aria-label="Danh mục">${options([{id:'',name:'Tất cả danh mục'},...state.categories],filter.category)}</select><select id="filter-fund" aria-label="Quỹ">${options([{id:'',name:'Tất cả nguồn'},{id:'general',name:'Tiền chung'},...state.funds],filter.fund)}</select></div><label>Tài khoản<select id="filter-account">${options([{id:'',name:'Tất cả tài khoản'},...state.accounts],filter.account)}</select></label><div id="flow-list"></div></section>`;
if(page==='reports'){const expenses=r.transactions.filter(t=>t.type==='expense');const chart=(key,label)=>{const groups={};expenses.forEach(t=>groups[t[key]]=(groups[t[key]]||0)+t.amount);return Object.entries(groups).sort((a,b)=>b[1]-a[1]).map(([id,n])=>`<div class="bar-row"><div><span>${esc(label(id))}</span><strong>${money(n)}</strong></div><div class="track"><span style="width:${n/r.expense*100}%"></span></div><small>${Math.round(n/r.expense*100)}% tổng chi</small></div>`).join('')||'<div class="empty"><span>◷</span><p>Chưa có chi tiêu trong tháng này.</p></div>'};html=`<div class="section-head"><h2>Bức tranh tài chính</h2><input type="month" id="report-month" value="${selectedMonth}" aria-label="Tháng báo cáo"></div><div class="report-metrics">${[['Tổng thu',r.income,'income'],['Tổng chi',r.expense,'expense'],['Chênh lệch',r.income-r.expense,'']].map(([l,v,c])=>`<div class="panel"><p>${l}</p><strong class="${c}">${money(v)}</strong></div>`).join('')}</div>${insight(selectedMonth)}<div class="charts"><section class="panel"><h2>Chi theo danh mục</h2>${chart('category',catName)}</section><section class="panel"><h2>Chi theo nguồn / quỹ</h2>${chart('from',fundName)}</section></div><p class="muted">Chuyển tiền, số dư ban đầu, điều chỉnh và chốt tháng không được tính vào thu nhập, chi tiêu. Tháng tính theo ngày địa phương trên thiết bị.</p>`}
if(page==='settings')html=`<div class="settings-grid"><section class="panel"><h2>Chốt tháng tự động</h2><p>Tự chốt các tháng còn thiếu theo thứ tự khi bạn mở app từ ngày đã chọn trong tháng mới.</p><form id="settings-form"><label>Ngày chốt trong tháng mới<input name="day" type="number" min="1" max="28" value="${state.settings.closingDay}" required></label><label class="checkbox"><input name="auto" type="checkbox" ${state.settings.autoClose?'checked':''}> Bật tự động chốt tháng</label><button class="primary">Lưu thiết lập</button></form></section><section class="panel"><h2>Sao lưu & dữ liệu</h2>${backupInfo()}<button class="secondary" data-money="accounts">Tài khoản & đối chiếu</button><button class="secondary" data-money="statement">Nhập sao kê</button><p>Dữ liệu chỉ có trên trình duyệt này. Hãy xuất bản sao lưu thường xuyên.</p><div class="stack"><button class="secondary" data-action="export">↓ Xuất tệp sao lưu JSON</button><label class="file-button">↑ Nhập tệp sao lưu<input id="import" type="file" accept=".json,application/json"></label><button class="secondary" data-action="install">Cài Ví An lên điện thoại</button><button class="danger" data-action="reset">Xóa toàn bộ dữ liệu</button></div></section><section class="panel categories"><div class="section-head"><h2>Danh mục</h2><button class="secondary" data-action="category">＋ Thêm</button></div>${state.categories.map(c=>`<div class="category-row"><span>${esc(c.name)} <small>${c.type==='income'?'Thu nhập':'Chi tiêu'}</small></span><button class="text-button" data-action="category" data-id="${c.id}">Sửa</button><button class="text-button danger-text" data-action="delete-category" data-id="${c.id}">Xóa</button></div>`).join('')}</section></div>`;
$('#content').innerHTML=html;if(page==='flow')drawFlow();bindInputs();}
function drawFlow(){const q=filter.q.toLocaleLowerCase('vi');$('#flow-list').innerHTML=txList(sorted(state.transactions.filter(t=>(!selectedMonth||month(t.date)===selectedMonth)&&(!filter.type||t.type===filter.type)&&(!filter.category||t.category===filter.category)&&(!filter.account||[t.account,t.fromAccount,t.toAccount].includes(filter.account))&&(!filter.fund||t.from===filter.fund||t.to===filter.fund)&&[t.note,catName(t.category),fundName(t.from),fundName(t.to),accountName(t.account),accountName(t.fromAccount),accountName(t.toAccount)].join(' ').toLocaleLowerCase('vi').includes(q))))}
function bindInputs(){for(const k of ['type','category','fund','account'])if($('#filter-'+k))$('#filter-'+k).onchange=e=>{filter[k]=e.target.value;drawFlow()};if($('#search'))$('#search').oninput=e=>{filter.q=e.target.value;drawFlow()};for(const id of ['filter-month','report-month'])if($('#'+id))$('#'+id).onchange=e=>{selectedMonth=e.target.value;render()};if($('#settings-form'))$('#settings-form').onsubmit=async e=>{e.preventDefault();try{const d=new FormData(e.target),n=structuredClone(state);n.settings={...n.settings,closingDay:Number(d.get('day')),autoClose:d.has('auto')};await commit(n);toast('Đã lưu thiết lập. Áp dụng khi mở app lần tiếp theo.')}catch(e){toast(e.message)}};if($('#import'))$('#import').onchange=importFile;}
function transactionForm(type='expense',id,source){const old=state.transactions.find(t=>t.id===id);type=old?.type||type;if(type==='account_transfer')return transferAccounts(id);if(type==='adjustment')return editAdjustment(id);modal(id?'Sửa giao dịch':'Thêm giao dịch',`${!id?'<button class="secondary" data-action="quick">Ghi chi nhanh</button><button class="secondary" data-money="account-transfer">Chuy?n t?i kho?n</button>':''}<div class="segmented">${['expense','income','transfer'].map(k=>`<button class="${type===k?'selected':''}" data-action="tx-type" data-type="${k}" data-id="${id||''}">${{expense:'Chi tiêu',income:'Thu nhập',transfer:'Chuyển tiền'}[k]}</button>`).join('')}</div><form id="tx-form"><label>Số tiền (VND)<input autofocus name="amount" class="amount-input" inputmode="numeric" pattern="[0-9]+" placeholder="0" value="${old?.amount||''}" required><small>Nhập số nguyên, ví dụ 1000000</small></label><label>Ngày<input name="date" type="date" max="${today()}" value="${old?.date||today()}" required></label>${type!=='transfer'?accountField(old?.account):''}${type!=='income'?`<label>Nguồn tiền<select name="from">${options([{id:'general',name:'Tiền chung'},...state.funds.filter(f=>(!f.archived||f.id===old?.from)&&(type==='transfer'||!f.target))],old?.from||source||'general')}</select></label>`:'<p class="form-note">Thu nhập được cộng vào tiền chung.</p>'}${type==='transfer'?`<label>Đích đến<select name="to">${options([{id:'general',name:'Tiền chung'},...state.funds.filter(f=>!f.archived)],old?.to||source&&'general'||state.funds.find(f=>!f.archived)?.id)}</select></label>`:`<label>Danh mục<select name="category" required>${options(state.categories.filter(c=>c.type===type),old?.category)}</select></label>`}<label>Ghi chú<input name="note" maxlength="200" placeholder="Khoản tiền này dành cho…" value="${esc(old?.note||'')}"></label><p id="form-error" role="alert" class="error"></p><button class="primary full">Lưu giao dịch</button></form>`);$('#tx-form').onsubmit=async e=>{e.preventDefault();try{const d=new FormData(e.target);const t={type,account:type!=='transfer'?d.get('account'):undefined,amount:Number(d.get('amount')),date:d.get('date'),from:type==='income'?'':d.get('from'),to:type==='income'?'general':type==='transfer'?d.get('to'):'',category:d.get('category')||'',note:d.get('note').trim()};await commit(changeTransaction(state,t,id));$('#modal').close();toast('Đã lưu giao dịch.')}catch(e){$('#form-error').textContent=e.message}}}
function fundForm(id){const f=state.funds.find(x=>x.id===id);modal(f?'Chỉnh sửa quỹ':'Một quỹ mới, một kế hoạch mới',`<form id="fund-form"><label>Tên quỹ<input name="name" maxlength="50" required value="${esc(f?.name||'')}" placeholder="Ví dụ: Ăn trưa"></label><label>Biểu tượng<select name="icon">${['🍜','☕','🎉','🛍️','🏠','✈️','🌱','🎓','❤️','🎯'].map(x=>`<option ${f?.icon===x?'selected':''}>${x}</option>`).join('')}</select></label><label>Màu quỹ<input type="color" name="color" value="${f?.color||'#568b6c'}"></label><button class="primary full">Lưu quỹ</button></form>`);$('#fund-form').onsubmit=async e=>{e.preventDefault();try{const d=new FormData(e.target),n=structuredClone(state),item={...f,id:id||uid(),name:d.get('name').trim(),icon:d.get('icon'),color:d.get('color'),archived:f?.archived||false};if(!item.name)throw Error('Vui lòng nhập tên quỹ.');if(f)n.funds[n.funds.findIndex(x=>x.id===id)]=item;else n.funds.push(item);await commit(n);$('#modal').close();toast('Đã lưu quỹ.')}catch(e){toast(e.message)}}}
function categoryForm(id){const c=state.categories.find(x=>x.id===id);modal('Danh mục',`<form id="category-form"><label>Tên danh mục<input name="name" required maxlength="50" value="${esc(c?.name||'')}"></label><label>Loại<select name="type" ${c?'disabled':''}>${options([{id:'expense',name:'Chi tiêu'},{id:'income',name:'Thu nhập'}],c?.type)}</select></label><button class="primary full">Lưu danh mục</button></form>`);$('#category-form').onsubmit=async e=>{e.preventDefault();try{const d=new FormData(e.target),n=structuredClone(state),item={id:id||uid(),name:d.get('name').trim(),type:c?.type||d.get('type')};if(c)n.categories[n.categories.findIndex(x=>x.id===id)]=item;else n.categories.push(item);await commit(n);$('#modal').close()}catch(e){toast(e.message)}}}
async function importFile(e){try{const file=e.target.files[0];if(!file)return;if(file.size>10*1024*1024)throw Error('Tệp quá lớn (tối đa 10 MB).');const data=validate(JSON.parse(await file.text()));const b=balances(data);modal('Xem trước bản sao lưu',`<p>${data.accounts.length} tài khoản · ${data.bills.filter(b=>!b.stop).length} khoản cố định · ${data.funds.filter(f=>f.target).length} mục tiêu · ${data.funds.length} quỹ · ${data.categories.length} danh mục · ${data.transactions.length} giao dịch · ${data.closings.length} lần chốt</p><p>Tổng tiền: <strong>${money(Object.values(b).reduce((a,v)=>a+v,0))}</strong></p><p class="error">Nhập sẽ thay thế toàn bộ dữ liệu trên thiết bị này. Hãy xuất bản sao lưu hiện tại trước khi tiếp tục.</p><button class="secondary" data-action="export">Xuất dữ liệu hiện tại</button><label>Nhập THAY THẾ để xác nhận<input id="import-confirm" autocomplete="off"></label><button class="primary full" id="do-import">Thay thế dữ liệu</button>`);$('#do-import').onclick=async()=>{try{if($('#import-confirm').value!=='THAY THẾ')throw Error('Vui lòng nhập đúng THAY THẾ.');data.revision=state.revision;delete data.settings.lastBackupAt;await commit(data);$('#modal').close();toast('Đã khôi phục bản sao lưu.')}catch(e){toast(e.message)}}}catch(e){toast('Không nhập được: '+e.message)}finally{e.target.value=''}}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-action],[data-page]');if(!el)return;e.preventDefault();try{if(el.dataset.page){page=el.dataset.page;render();window.scrollTo(0,0);return}const a=el.dataset.action,id=el.dataset.id;planAction(a,id);if(a==='dismiss')$('#modal').close();if(a==='home'){page='overview';render()}if(a==='add')transactionForm();if(a==='transfer')transactionForm('transfer');if(a==='tx-type')transactionForm(el.dataset.type,id||undefined);if(a==='fund')fundForm(id);if(a==='category')categoryForm(id);if(a==='detail'&&['account_transfer','adjustment'].includes(state.transactions.find(t=>t.id===id)?.type)){extendedDetail(id);return}if(a==='detail'){const t=state.transactions.find(t=>t.id===id),locked=t.closingId||state.closings.some(c=>month(t.date)<=c.month);modal('Chi tiết giao dịch',`<div class="detail-amount">${money(t.amount)}</div><p>${{income:'Thu nhập',expense:'Chi tiêu',transfer:'Chuyển tiền'}[t.type]} · ${t.date.split('-').reverse().join('/')}</p><p>${esc(t.type==='income'?'Tiền chung':fundName(t.from))}${t.type==='transfer'?' → '+esc(fundName(t.to)):''}</p><p>${esc(catName(t.category))}</p><p>Tài khoản · ${esc(accountName(t.account))}</p><p>${esc(t.note)}</p>${locked?'<p class="form-note">Giao dịch thuộc tháng đã chốt, được khóa chỉnh sửa.</p>':`<div class="actions"><button class="secondary" data-action="edit-tx" data-id="${id}">Sửa giao dịch</button><button class="danger" data-action="delete-tx" data-id="${id}">Xóa giao dịch</button></div>`}`)}if(a==='edit-tx')transactionForm('expense',id);if(a==='delete-tx')confirmDialog('Xóa giao dịch?','Số dư sẽ được tính lại. Thao tác bị từ chối nếu khiến một nguồn tiền bị âm.',()=>commit(changeTransaction(state,null,id)),'Xóa giao dịch');if(a==='fund-detail'){const f=state.funds.find(f=>f.id===id);modal(esc(f.name),`<div class="detail-amount">${money(balances(state)[id])}</div><div class="actions"><button class="secondary" data-action="fund" data-id="${id}">Chỉnh sửa</button><button class="secondary" data-action="fund-transfer" data-id="${id}">Chuyển tiền</button><button class="text-button" data-action="archive" data-id="${id}">${f.archived?'Khôi phục':'Lưu trữ'}</button></div>${f.target?'<button class="secondary" data-action="goals">Xem mục tiêu tiết kiệm</button>':''}<h3>Lịch sử quỹ</h3>${txList(sorted(state.transactions.filter(t=>t.from===id||t.to===id)))}`)}if(a==='fund-transfer')transactionForm('transfer',undefined,id);if(a==='archive'){const f=state.funds.find(f=>f.id===id);if(!f.archived&&balances(state)[id]!==0)throw Error('Hãy chuyển hết tiền về tiền chung trước khi lưu trữ.');confirmDialog(f.archived?'Khôi phục quỹ?':'Lưu trữ quỹ?','Lịch sử giao dịch được giữ nguyên.',()=>{const n=structuredClone(state);n.funds.find(f=>f.id===id).archived=!f.archived;return commit(n)})}if(a==='delete-category'){if(state.bills.some(b=>b.category===id)||state.transactions.some(t=>t.category===id))throw Error('Danh mục đã được sử dụng. Bạn có thể đổi tên, không thể xóa.');confirmDialog('Xóa danh mục?','Danh mục chưa được sử dụng sẽ bị xóa.',()=>{const n=structuredClone(state);n.categories=n.categories.filter(c=>c.id!==id);return commit(n)})}if(a==='close-preview'){const m=$('#close-month').value,items=closePreview(state,m);const candidate=closeMonth(state,m);confirmDialog('Chốt tháng '+esc(m),`${items.map(i=>`${esc(fundName(i.fundId))}: <strong>${money(i.amount)}</strong>`).join('<br>')||'Không có số dư cần chuyển.'}<br><br>Tổng chuyển về tiền chung: <strong>${money(items.reduce((a,i)=>a+i.amount,0))}</strong>.<br>Tháng này và các tháng trước sẽ bị khóa chỉnh sửa.${m===month()?'<br><strong>Bạn đang chốt tháng hiện tại; không thể nhập thêm giao dịch trong tháng sau khi chốt.</strong>':''}`,()=>commit(candidate),'Xác nhận chốt tháng')}if(a==='export'){await exportBackup();return;}if(a==='reset'){modal('Xóa toàn bộ dữ liệu?',`<p class="error">Tất cả quỹ, danh mục, giao dịch và lịch sử chốt trên thiết bị này sẽ bị xóa. Thao tác không thể hoàn tác.</p><button class="secondary" data-action="export">Xuất sao lưu trước</button><label>Nhập XÓA để xác nhận<input id="reset-confirm" autocomplete="off"></label><button class="danger full" id="do-reset">Xóa vĩnh viễn</button>`);$('#do-reset').onclick=async()=>{try{if($('#reset-confirm').value!=='XÓA')throw Error('Vui lòng nhập đúng XÓA.');await commit({...initial(),revision:state.revision});$('#modal').close();toast('Đã xóa dữ liệu.')}catch(e){toast(e.message)}}}if(a==='install'){if(deferredInstall){await deferredInstall.prompt();deferredInstall=null}else modal('Cài Ví An',`<p><strong>iPhone / iPad:</strong> mở bằng Safari, chọn Chia sẻ → Thêm vào Màn hình chính.</p><p><strong>Android:</strong> mở bằng Chrome, chọn menu ⋮ → Cài đặt ứng dụng hoặc Thêm vào màn hình chính.</p><p>Ứng dụng cần được mở qua HTTPS (hoặc localhost trên máy tính). Mở lần đầu khi có mạng và chờ tải hoàn tất để dùng offline.</p>`)}}catch(e){toast(e.message)}});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e});window.addEventListener('online',()=>state&&render());window.addEventListener('offline',()=>state&&render());
try{state=await read();render();try{const n=autoClose(state);if(n!==state){await commit(n);toast('Đã tự động chốt các tháng còn thiếu.')}}catch(e){toast('Chưa thể tự động chốt: '+e.message)}if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast('Chưa kích hoạt được offline. Hãy mở qua HTTPS hoặc localhost.'));}catch(e){$('#app').innerHTML=`<main><h1>Chưa mở được dữ liệu</h1><p>${esc(e.message)}</p><p>Cho phép lưu trữ trình duyệt rồi tải lại. Dữ liệu hiện tại chưa bị thay đổi.</p><button onclick="location.reload()">Thử lại</button></main>`}

function overviewTools(){
  const d=daily(state), next=d.pending[0];
  const recent=sorted(state.transactions).filter(t=>t.type==='expense'&&!t.billId&&
    (t.from==='general'||state.funds.some(f=>f.id===t.from&&!f.archived)));
  const unique=[...new Map(recent.map(t=>[JSON.stringify([t.from,t.category,t.note,t.amount]),t])).values()].slice(0,4);
  return `<section class="panel planner">
    <div class="section-head"><h2>Còn có thể chi hôm nay</h2><small>Còn ${d.days} ngày</small></div>
    <strong class="allowance">${money(d.left)}</strong>
    <p>Đã chi linh hoạt ${money(d.used)} · Dự kiến hôm nay ${money(d.limit)}</p>
    <details><summary>Xem theo nguồn tiền</summary>
    ${d.rows.map(x=>`<div class="plan-row"><span>${esc(fundName(x.id))}<small>Đã chi ${money(x.used)}</small></span><b>${money(x.left)}</b></div>`).join('')}
    <p>Chia đều số tiền đầu ngày sau khi dành tiền cho hóa đơn tháng này cho số ngày còn lại, kể cả hôm nay. Tính riêng từng nguồn, không dùng tiền tiết kiệm hay bù phần chi vượt quỹ khác.</p></details>
    ${d.shortfall?`<p class="error">Tiền chung còn thiếu ${money(d.shortfall)} cho các khoản cố định.</p>`:''}
    <div class="plan-row"><span>${next?`${next.due<today()?'Quá hạn':next.due===today()?'Đến hạn hôm nay':'Sắp tới'} · ${esc(next.name)} (${next.due.slice(8)}/${next.due.slice(5,7)})`:'Khoản cố định'}<small>${d.pending.length} khoản chưa trả · ${money(d.reserve)}</small></span><button class="secondary" data-action="bills">Quản lý</button></div>
    <div class="plan-row"><button class="primary" data-action="quick">＋ Ghi chi nhanh</button><button class="secondary" data-action="goals">Tiết kiệm</button></div>
    ${unique.length?`<div class="chips">${unique.map(t=>`<button data-action="quick" data-id="${t.id}">${esc(t.note||catName(t.category))} · ${money(t.amount)}</button>`).join('')}</div>`:''}
  </section>`;
}
function insight(m){
  if(!m||m>month())return '';
  const h=habits(state,m), top=h.categories[0];
  return `<section class="panel planner"><h2>Thói quen chi tiêu</h2>${top?`
    <strong class="allowance">${money(h.average)} / ngày</strong>
    <p>${h.count} lần chi · Nhiều tiền nhất cho ${esc(catName(top.id))} (${money(top.total)})</p>
    <p>${h.diff===null?'Chưa có khoản chi cùng kỳ tháng trước để so sánh.':`Trong ${h.days} ngày đầu tháng, bạn chi ${h.diff===0?'bằng':(h.diff>0?'nhiều hơn ':'ít hơn ')+money(Math.abs(h.diff))+' so với'} cùng kỳ tháng trước.`}</p>
    ${h.categories.map(g=>`<div class="plan-row"><span>${esc(catName(g.id))}<small>${g.count} lần chi</small></span><b>${money(Math.round(g.total/g.count))} / lần</b></div>`).join('')}`:'<p>Ghi khoản chi đầu tiên để xem mức chi trung bình và thói quen theo danh mục.</p>'}</section>`;
}
function planForm(title,fields,label,submit){
  modal(title,`<form id="plan-form">${fields}<p role="alert" class="error"></p><button class="primary full">${label}</button></form>`);
  const opened=today();const form=$('#plan-form');
  const amount=form.elements.amount;
  if(amount){
    amount.oninput=()=>{try{form.querySelector('output').textContent=money(parseMoney(amount.value))}
    catch{form.querySelector('output').textContent='Ví dụ 35000, 35k, 1tr5'}};
    amount.oninput();
  }
  form.onsubmit=async e=>{
    e.preventDefault();
    const button=form.querySelector('.primary');button.disabled=true;
    try{if(today()!==opened)throw Error('Đã sang ngày mới. Đóng và mở lại biểu mẫu.');await submit(Object.fromEntries(new FormData(form)));$('#modal').close();toast('Đã lưu.')}
    catch(err){form.querySelector('.error').textContent=err.message;button.disabled=false}
  };
}
const amountField=(v='')=>`<label>Số tiền (VND)<input name="amount" inputmode="numeric" autocomplete="off" class="amount-input" placeholder="35k" value="${v}" required><output></output></label><div class="inline"><button type="button" class="secondary" data-action="unit" data-id="k">k · nghìn</button><button type="button" class="secondary" data-action="unit" data-id="tr">tr · triệu</button></div>`;
const expenseOptions=id=>options(state.categories.filter(c=>c.type==='expense'),id);
function quickForm(t){
  const sources=[{id:'general',name:'Tiền chung'},...state.funds.filter(f=>!f.target&&!f.archived)];
  const b=balances(state);
  planForm('Ghi chi hôm nay',amountField(t?.amount)+`
    ${accountField(t?.account)}<div class="chips">${['20k','35k','50k','100k','200k'].map(n=>`<button type="button" data-action="preset" data-id="${n}">${n}</button>`).join('')}</div>
    <label>Nguồn<select name="from">${options(sources.map(x=>({...x,name:x.name+' · '+money(b[x.id])})),t?.from)}</select></label>
    <label>Danh mục<select name="category" required>${expenseOptions(t?.category)}</select></label>
    <label>Ghi chú<input name="note" maxlength="200" value="${esc(t?.note)}"></label>`,'Ghi chi',d=>
      commit(changeTransaction(state,{...d,amount:parseMoney(d.amount),type:'expense',date:today(),to:''})));
  $('#plan-form input').focus();
}
function showBills(){
  const items=billsFor(state);
  modal('Khoản cố định tháng '+today().slice(5,7),`<div class="planner">
    <p>Lặp hằng tháng, dự trù từ tiền chung. Chỉ ghi chi khi bạn xác nhận đã trả.</p>
    ${items.map(b=>`<div class="bill"><div class="plan-row"><span>${esc(b.name)}<small>Hạn ${b.due.split('-').reverse().join('/')} · ${b.paid?'Đã trả':b.due<today()?'Quá hạn':'Chưa trả'}</small></span><b>${money(b.paid?.amount??b.amount)}</b></div>
    <div class="inline">${b.paid?`<button class="secondary" data-action="detail" data-id="${b.paid.id}">Xem khoản chi</button>`:`<button class="secondary" data-action="pay" data-id="${b.id}">Ghi đã trả</button>`}
    <button class="text-button" data-action="bill" data-id="${b.id}">Sửa</button><button class="text-button danger-text" data-action="stop" data-id="${b.id}">Dừng lặp</button></div></div>`).join('')||'<p>Chưa có khoản cố định. Thêm tiền nhà, Internet hoặc phí đăng ký.</p>'}
    <button class="primary full" data-action="bill">＋ Thêm khoản cố định</button></div>`);
}
function billForm(b){
  planForm(b?'Sửa khoản cố định':'Khoản cố định mới',`
    <label>Tên khoản<input required name="name" maxlength="60" placeholder="Tiền nhà" value="${esc(b?.name)}"></label>
    ${amountField(b?.amount)}
    <label>Ngày đến hạn hằng tháng<input type="number" min="1" max="31" required name="day" value="${b?.day||1}"></label>
    <small>Tháng ngắn hơn sẽ dùng ngày cuối tháng. Bắt đầu từ tháng này.</small>
    <label>Danh mục<select name="category" required>${expenseOptions(b?.category)}</select></label>`,'Lưu khoản cố định',d=>{
    const n=structuredClone(state);
    const item={id:b?.id||uid(),name:d.name.trim(),day:Number(d.day),amount:parseMoney(d.amount),category:d.category,start:b?.start||month()};
    if(b)n.bills[n.bills.findIndex(x=>x.id===b.id)]=item;else n.bills.push(item);
    return commit(n);
  });
}
function showGoals(){
  const b=balances(state), goals=state.funds.filter(f=>f.target&&!f.archived);
  modal('Mục tiêu tiết kiệm',`<div class="planner"><p>Chuyển tiền từ tiền chung vào mục tiêu. Tiền đã góp được giữ lại khi chốt tháng.</p>
    ${goals.map(f=>`<div class="bill"><div class="plan-row"><span>${esc(f.name)}<small>${money(b[f.id])} / ${money(f.target)}</small></span><b>${b[f.id]>=f.target?'Đã đạt':Math.floor(b[f.id]*100/f.target)+'%'}</b></div>
      <progress value="${Math.min(f.target,b[f.id])}" max="${f.target}"></progress>
      <p>Còn thiếu ${money(Math.max(0,f.target-b[f.id]))}</p>
      <div class="inline"><button class="secondary" data-action="deposit" data-id="${f.id}">Góp tiền</button><button class="secondary" data-action="withdraw" data-id="${f.id}">Rút</button><button class="text-button" data-action="goal" data-id="${f.id}">Sửa</button><button class="text-button" data-action="fund-detail" data-id="${f.id}">Lịch sử</button></div></div>`).join('')||'<p>Bắt đầu với một mục tiêu như du lịch hoặc dự phòng.</p>'}
    <button class="primary full" data-action="goal">＋ Tạo mục tiêu</button></div>`);
}
function planAction(a,id){
  const t=state.transactions.find(x=>x.id===id);
  const b=state.bills.find(x=>x.id===id);
  const f=state.funds.find(x=>x.id===id);
  if(a==='quick')quickForm(t);
  if(a==='unit'){const field=$('#plan-form input[name=amount]');field.value=field.value.replace(/(tr|k)$/i,'')+id;field.oninput();field.focus()}
  if(a==='preset'){const field=$('#plan-form input');field.value=id;field.oninput()}
  if(a==='bills')showBills();
  if(a==='bill')billForm(b);
  if(a==='stop')confirmDialog('Dừng lặp?',`Bỏ dự trù cho ${esc(b.name)} từ tháng này. Các giao dịch đã ghi vẫn được giữ.`,()=>{
    const n=structuredClone(state);n.bills.find(x=>x.id===id).stop=month();return commit(n);
  });
  if(a==='pay')planForm('Ghi đã trả',`<p>${esc(b.name)} · Tiền chung · Hôm nay</p>${accountField()}${amountField(b.amount)}<p>Chỉ ghi sổ khoản bạn đã thanh toán.</p>`,'Xác nhận ghi chi',d=>
    commit(changeTransaction(state,{type:'expense',account:d.account,from:'general',to:'',date:today(),amount:parseMoney(d.amount),category:b.category,note:b.name,billId:id})));
  if(a==='goals')showGoals();
  if(a==='goal')planForm('Mục tiêu tiết kiệm',`<label>Tên mục tiêu<input name="name" required maxlength="50" placeholder="Du lịch" value="${esc(f?.name)}"></label>${amountField(f?.target)}`,'Lưu mục tiêu',d=>{
    const n=structuredClone(state), goal={name:d.name.trim(),target:parseMoney(d.amount)};
    if(f)Object.assign(n.funds.find(x=>x.id===id),goal);
    else n.funds.push({...goal,id:uid(),archived:false,color:'#508466',icon:'🎯'});
    return commit(n);
  });
  if(a==='deposit'||a==='withdraw'){
    const add=a==='deposit',from=add?'general':id;
    planForm(add?'Góp tiền':'Rút về tiền chung',`<p>${esc(f.name)} · Có thể ${add?'góp':'rút'} ${money(balances(state)[from])}</p>${amountField()}`,'Xác nhận chuyển',d=>
      commit(changeTransaction(state,{type:'transfer',from,to:add?id:'general',date:today(),amount:parseMoney(d.amount),category:'',note:(add?'Góp ':'Rút ')+f.name})));
  }
}


function refreshDay(){
  if(state && displayedDate!==today() && !$('#modal').open && !document.hidden){
    if(selectedMonth===month(displayedDate)) selectedMonth=month();
    render();
  }
}
document.addEventListener('visibilitychange',refreshDay);
$('#modal').addEventListener('close',refreshDay);
setInterval(refreshDay,60000);

function accountName(id){return state.accounts.find(a=>a.id===id)?.name||'—'}
function transactionLabel(t){return t.type==='account_transfer'?'Chuyển tài khoản':t.type==='adjustment'?'Điều chỉnh số dư':catName(t.category)}
function transactionSource(t){
 if(t.type==='account_transfer')return accountName(t.fromAccount)+' → '+accountName(t.toAccount);
 if(t.type==='transfer')return fundName(t.from)+' → '+fundName(t.to);
 return accountName(t.account)+' · '+(t.type==='income'||t.direction==='increase'?'Tiền chung':fundName(t.from));
}
function accountField(id,name='account',label='Tài khoản thanh toán'){
 const accounts=state.accounts.filter(a=>!a.archived||a.id===id),b=accountBalances(state);
 return `<label>${label}<select name="${name}" required>${accounts.length>1&&!id?'<option value="">Chọn tài khoản</option>':''}${options(accounts.map(a=>({...a,name:a.name+' · '+money(b[a.id])})),id)}</select></label>`;
}
function accountSummary(){const b=accountBalances(state);return `<section class="panel accounts-panel"><div class="section-head"><h2>Tiền đang ở đâu?</h2><button class="text-button" data-money="accounts">Quản lý tài khoản</button></div><div class="account-chips">${state.accounts.filter(a=>!a.archived).map(a=>`<button data-money="account-detail" data-id="${a.id}"><span>${esc(a.name)}</span><strong>${money(b[a.id])}</strong></button>`).join('')}</div><p class="muted">Tài khoản là nơi giữ tiền. Quỹ là ngân sách dành cho từng mục đích. Tổng tiền chỉ được tính một lần.</p><div class="inline"><button class="secondary" data-money="account-transfer">Chuyển giữa tài khoản</button><button class="secondary" data-money="statement">Nhập sao kê</button></div></section>`}
function accountsModal(){const b=accountBalances(state);modal('Tài khoản của bạn',`<p>Tạo tiền mặt, Vietcombank hoặc ví điện tử. Số dư do bạn ghi sổ, chưa tự đồng bộ ngân hàng.</p>${state.accounts.map(a=>`<div class="plan-row"><button data-money="account-detail" data-id="${a.id}">${esc(a.name)}${a.archived?' · Đã lưu trữ':''}</button><strong>${money(b[a.id])}</strong></div>`).join('')}<button class="primary full" data-money="account">＋ Thêm tài khoản</button><button class="secondary full" data-money="account-transfer">Chuyển tiền giữa tài khoản</button>`)}
function accountForm(id){const a=state.accounts.find(a=>a.id===id);planForm(a?'Sửa tài khoản':'Thêm tài khoản',`<label>Tên<input name="name" maxlength="60" required value="${esc(a?.name)}" placeholder="Vietcombank"></label><label>Loại<select name="kind">${options([{id:'cash',name:'Tiền mặt'},{id:'bank',name:'Ngân hàng'},{id:'wallet',name:'Ví điện tử'}],a?.kind)}</select></label>${a?'':`<label>Số dư ban đầu (VND)<input name="opening" inputmode="numeric" value="0" required></label><label>Ngày bắt đầu theo dõi<input name="date" type="date" value="${today()}" max="${today()}" required></label><p>Tiền này phải chưa được ghi trong app. Nếu tiền đã ở Tài khoản ban đầu, để 0 rồi chuyển giữa tài khoản. Khi nhập sao kê cũ, chọn số dư và ngày trước kỳ sao kê.</p>`}`,'Lưu tài khoản',d=>{
 let n=structuredClone(state);if(a)Object.assign(n.accounts.find(x=>x.id===id),{name:d.name.trim(),kind:d.kind});else{
  const newId=uid(),amount=d.opening.trim()==='0'?0:parseMoney(d.opening);
  n.accounts.push({id:newId,name:d.name.trim(),kind:d.kind,archived:false});
  if(amount)n=changeTransaction(n,{type:'adjustment',direction:'increase',account:newId,amount,date:d.date,from:'',to:'',category:'',note:'Số dư ban đầu · '+d.name.trim()});
 }return commit(n);
 })}
function accountDetail(id){const a=state.accounts.find(x=>x.id===id);const ts=sorted(state.transactions.filter(t=>[t.account,t.fromAccount,t.toAccount].includes(id)));modal(esc(a.name),`<div class="detail-amount">${money(accountBalances(state)[id])}</div><div class="inline"><button class="secondary" data-money="account" data-id="${id}">Sửa tên / loại</button>${!a.archived?`<button class="secondary" data-money="reconcile" data-id="${id}">Đối chiếu số dư</button>`:''}<button class="text-button" data-money="archive-account" data-id="${id}">${a.archived?'Khôi phục':'Lưu trữ'}</button></div>${a.checkedAt?`<p class="muted">Lần đối chiếu gần nhất ${new Date(a.checkedAt).toLocaleString('vi-VN')}. Số dư có thể đã thay đổi sau đó.</p>`:''}<h3>Lịch sử gần đây</h3>${txList(ts.slice(0,30))}<button class="secondary full" data-money="account-flow" data-id="${id}">Xem toàn bộ trong Dòng tiền</button>`)}
function transferAccounts(id){const old=state.transactions.find(t=>t.id===id);planForm(old?'Sửa chuyển tài khoản':'Chuyển giữa tài khoản',`${accountField(old?.fromAccount,'fromAccount','Từ tài khoản')}${accountField(old?.toAccount,'toAccount','Đến tài khoản')}${amountField(old?.amount)}<label>Ngày<input name="date" type="date" max="${today()}" value="${old?.date||today()}" required></label><label>Ghi chú<input name="note" maxlength="200" value="${esc(old?.note)}" placeholder="Rút tiền mặt"></label><p>Không thay đổi tổng tiền, số dư quỹ hoặc báo cáo thu chi.</p>`,'Lưu chuyển tiền',d=>commit(changeTransaction(state,{...d,type:'account_transfer',amount:parseMoney(d.amount),category:'',from:'',to:''},id)))}
function extendedDetail(id){const t=state.transactions.find(x=>x.id===id),locked=state.closings.some(c=>c.month>=month(t.date));modal(transactionLabel(t),`<div class="detail-amount">${t.direction==='decrease'?'−':t.direction==='increase'?'+':''}${money(t.amount)}</div><p>${esc(transactionSource(t))}</p><p>${t.date.split('-').reverse().join('/')} · ${esc(t.note)}</p><p>Không tính vào thu nhập hoặc chi tiêu.</p>${locked?'<p>Tháng đã chốt được khóa chỉnh sửa.</p>':`<div class="actions"><button class="secondary" data-action="edit-tx" data-id="${id}">Sửa</button><button class="danger" data-action="delete-tx" data-id="${id}">Xóa</button></div>`}`)}
function editAdjustment(id){const t=state.transactions.find(x=>x.id===id);planForm('Sửa điều chỉnh số dư',`${accountField(t.account)}${amountField(t.amount)}<label>Chiều<select name="direction">${options([{id:'increase',name:'Tăng số dư'},{id:'decrease',name:'Giảm số dư'}],t.direction)}</select></label><label>Nguồn ngân sách bị giảm<select name="from">${options([{id:'general',name:'Tiền chung'},...state.funds],t.from)}</select></label><small>Nếu tăng, tiền được cộng vào tiền chung.</small><label>Ngày<input name="date" type="date" required value="${t.date}" max="${today()}"></label><label>Lý do<input required name="note" maxlength="200" value="${esc(t.note)}"></label>`,'Lưu điều chỉnh',d=>commit(changeTransaction(state,{...d,type:'adjustment',amount:parseMoney(d.amount),from:d.direction==='decrease'?d.from:'',to:'',category:''},id)))}
function reconcileForm(id){
 const current=accountBalances(state)[id];
 planForm('Đối chiếu · '+esc(accountName(id)),`<p>Số dư trong sổ hôm nay <strong>${money(current)}</strong></p><label>Số dư thực tế hôm nay (VND)<input name="actual" inputmode="numeric" required placeholder="0"></label><p id="difference" aria-live="polite"></p><p>Hãy kiểm tra khoản bỏ sót, trùng hoặc sai tài khoản trong lịch sử trước khi điều chỉnh.</p><label>Nguồn ngân sách bị giảm<select name="from">${options([{id:'general',name:'Tiền chung'},...state.funds.filter(f=>!f.archived)])}</select></label><small>Chênh lệch tăng được cộng vào tiền chung. Điều chỉnh không tính là thu chi.</small><label>Ghi chú đối chiếu<input name="note" maxlength="200" placeholder="Kiểm tra số dư với ngân hàng"></label>`,'Xem trước đối chiếu',d=>{
 const actual=d.actual.trim()==='0'?0:parseMoney(d.actual),delta=actual-current;
 setTimeout(()=>confirmDialog(delta?'Xác nhận điều chỉnh?':'Xác nhận số dư khớp',`Số dư thực tế ${money(actual)}. ${delta?'Ghi giao dịch '+(delta>0?'tăng ':'giảm ')+money(Math.abs(delta))+'.':'Không tạo giao dịch.'} ${delta<0?'Trừ vào '+esc(fundName(d.from))+'.':''}`,async()=>{
  if(accountBalances(state)[id]!==current)throw Error('Sổ đã thay đổi. Vui lòng đối chiếu lại.');
  let n=delta?reconcile(state,{account:id,actual,from:d.from,note:d.note}):structuredClone(state);
  n.accounts.find(a=>a.id===id).checkedAt=new Date().toISOString();await commit(n);
 },delta?'Ghi điều chỉnh':'Đã kiểm tra'),0);
 });
 const input=$('#plan-form [name=actual]');input.oninput=()=>{try{const actual=input.value.trim()==='0'?0:parseMoney(input.value);$('#difference').textContent=actual===current?'Số dư đã khớp.':`Lệch ${money(actual-current)} so với sổ.`}catch{$('#difference').textContent='Nhập số nguyên VND từ 0.'}};
}
function backupInfo(){const b=backupStatus(state);return `<p class="muted">${b.last?'Lần tạo tệp gần nhất '+new Date(b.last).toLocaleString('vi-VN'):'Chưa tạo tệp sao lưu trên thiết bị này.'} Nhắc lại sau 7 ngày khi mở app. Hãy kiểm tra tệp đã được tải về.</p>`}
function backupBanner(){const b=backupStatus(state);return b.due?`<section class="tip backup-reminder"><div><strong>${b.days===null?'Bảo vệ sổ thu chi của bạn':b.days+' ngày chưa tạo sao lưu'}</strong><p>Tạo tệp để có thể phục hồi nếu đổi hoặc mất điện thoại.</p></div><button class="secondary" data-action="export">Tạo sao lưu</button></section>`:''}
async function exportBackup(){
 const n=structuredClone(state),at=new Date().toISOString();n.settings.lastBackupAt=at;
 const blob=new Blob([JSON.stringify(n,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=`vi-an-${today()}-${Date.now()}.json`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
 await commit(n);toast('Đã tạo tệp sao lưu. Hãy kiểm tra thư mục tải xuống.');
}

function statementStart(account){
 modal('Nhập sao kê Excel / CSV',`<p>Tệp được đọc trên thiết bị. App không kết nối ngân hàng hoặc tải sao kê lên máy chủ.</p>${accountField(account,'importAccount','Tài khoản nhận dữ liệu')}<label>Chọn tệp XLSX, XLS hoặc CSV<input id="statement-file" type="file" accept=".xlsx,.xls,.csv"></label><p class="muted">Tối đa 5 MB, 1.000 dòng giao dịch mỗi lần. Nếu là tài khoản mới, ghi số dư đầu kỳ trước ngày giao dịch đầu tiên. Không dùng số dư hiện tại làm số dư đầu kỳ.</p><button class="secondary" id="sample-statement">Tải CSV mẫu</button><p id="statement-error" class="error" role="alert"></p>`);
 $('#sample-statement').onclick=()=>{
  const sample='\uFEFFNgày,Diễn giải,Ghi nợ,Ghi có,Mã giao dịch\r\n'+today()+',Lương,0,10000000,DEMO-THU\r\n'+today()+',Ăn trưa,35000,0,DEMO-CHI\r\n';
  const u=URL.createObjectURL(new Blob([sample],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='sao-ke-mau.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),3000);
 };
 $('#statement-file').onchange=async e=>{
  const file=e.target.files[0],account=$('[name=importAccount]').value,error=$('#statement-error');if(!file)return;
  try{
   if(!account)throw Error('Chọn tài khoản trước khi chọn tệp.');
   if(!/\.(xlsx|xls|csv)$/i.test(file.name)||file.size>5*1024*1024)throw Error('Chọn Excel hoặc CSV không quá 5 MB.');
   e.target.disabled=true;error.textContent='Đang đọc tệp…';
   const data=await file.arrayBuffer();
   const sheets=await new Promise((resolve,reject)=>{
    const worker=new Worker('./statement-worker.js'),timeout=setTimeout(()=>{worker.terminate();reject(Error('Tệp đọc quá lâu. Hãy xuất ít dòng hơn.'))},15000);
    worker.onmessage=ev=>{clearTimeout(timeout);worker.terminate();ev.data.error?reject(Error(ev.data.error)):resolve(ev.data.sheets)};
    worker.onerror=()=>{clearTimeout(timeout);worker.terminate();reject(Error('Không đọc được tệp. Thử lưu thành CSV UTF-8.'))};worker.postMessage(data,[data]);
   });
   if(!error.isConnected||!$('#modal').open)return;
   if(!sheets.length)throw Error('Tệp không có bảng dữ liệu.');
   statementMapping(sheets,account);
  }catch(err){if(error.isConnected){error.textContent=err.message;e.target.disabled=false;e.target.value=''}}
 };
}
function statementMapping(sheets,account){
 let sheetIndex=0,headerIndex=0;
 const findHeader=rows=>{let best=0,score=-1;rows.slice(0,50).forEach((r,i)=>{const value=r.map(normalized).join('|'),n=['ngay','date','ghi no','debit','ghi co','credit','amount','so tien'].filter(x=>value.includes(x)).length;if(n>score){best=i;score=n}});return best};
 headerIndex=findHeader(sheets[0].rows);
 const draw=()=>{
  const sheet=sheets[sheetIndex],headers=sheet.rows[headerIndex]||[],count=Math.max(headers.length,1);
  const cols=[{id:'',name:'Không chọn'},...Array.from({length:count},(_,i)=>({id:String(i),name:`Cột ${i+1} · ${String(headers[i]??'').slice(0,60)}`}))];
  const guess=patterns=>{const i=headers.findIndex(v=>patterns.some(p=>p.test(normalized(v))));return i<0?'':String(i)};
  const field=(name,label,patterns)=>`<label>${label}<select name="${name}">${options(cols,guess(patterns))}</select></label>`;
  modal('Chọn cột sao kê',`<form id="mapping-form"><p>Kiểm tra cột kỹ trước khi nhập vào ${esc(accountName(account))}.</p><label>Bảng dữ liệu<select id="sheet-select">${options(sheets.map((s,i)=>({id:String(i),name:s.name})),String(sheetIndex))}</select></label><label>Dòng tiêu đề<input id="header-line" type="number" min="1" max="${Math.min(50,sheet.rows.length)}" value="${headerIndex+1}"></label><details><summary>Xem các dòng đầu</summary><div class="sheet-sample">${sheet.rows.slice(0,Math.max(8,headerIndex+4)).map((r,i)=>`<p>${i+1}. ${esc(r.join(' | '))}</p>`).join('')}</div></details>
  ${field('date','Ngày giao dịch',[/ngay.*(giao dich|hach toan)/,/transaction date/,/^ngay$/,/^date$/])}
  <label>Kiểu số tiền<select name="mode"><option value="split">Hai cột Ghi nợ (chi) và Ghi có (thu)</option><option value="signed">Một cột số tiền, âm là chi / dương là thu</option></select></label>
  ${field('debit','Cột Ghi nợ / Chi',[/ghi no/,/debit/,/^chi$/,/tien ra/])}
  ${field('credit','Cột Ghi có / Thu',[/ghi co/,/credit/,/^thu$/,/tien vao/])}
  ${field('amount','Cột số tiền có dấu (nếu dùng một cột)',[/^so tien$/,/^amount$/])}
  ${field('note','Nội dung / Diễn giải',[/dien giai/,/noi dung/,/description/,/details/])}
  ${field('ref','Mã giao dịch (nếu có)',[/ma giao dich/,/so tham chieu/,/reference/,/transaction id/])}
  <label>Dấu phân cách số trong tệp<select name="format"><option value="vi">Việt Nam · 1.234.567 hoặc 1.234.567,00</option><option value="en">Quốc tế · 1,234,567 hoặc 1,234,567.00</option></select></label>
  <label>Dòng bắt đầu dữ liệu<input type="number" required name="start" min="${headerIndex+2}" max="${sheet.rows.length}" value="${headerIndex+2}"></label><label>Dòng kết thúc dữ liệu<input type="number" required name="end" min="${headerIndex+2}" max="${sheet.rows.length}" value="${sheet.rows.length}"></label>
  <label class="checkbox"><input type="checkbox" name="reverse">Tệp xếp mới nhất trước (đảo thứ tự trong cùng ngày)</label><p class="muted">Ngày dạng ngày/tháng/năm. Bỏ phần tiêu đề, số dư và tổng cộng khỏi khoảng dòng giao dịch.</p><p class="error" role="alert"></p><button class="primary full">Xem trước</button></form>`);
  $('#sheet-select').onchange=e=>{sheetIndex=Number(e.target.value);headerIndex=findHeader(sheets[sheetIndex].rows);draw()};
  $('#header-line').onchange=e=>{const value=Number(e.target.value);if(Number.isInteger(value)&&value>=1&&value<=Math.min(50,sheet.rows.length)){headerIndex=value-1;draw()}};
  $('#mapping-form').onsubmit=e=>{e.preventDefault();try{
   const d=Object.fromEntries(new FormData(e.target)),used=[d.date,d.note,d.ref,d.mode==='split'?d.debit:d.amount,...(d.mode==='split'?[d.credit]:[])].filter(x=>x!=='');
   if(d.date===''||(d.mode==='split'?(d.debit===''||d.credit===''):d.amount===''))throw Error('Chọn đủ cột ngày và số tiền.');
   if(new Set(used).size!==used.length)throw Error('Mỗi trường cần một cột riêng.');
   const start=Number(d.start),end=Number(d.end);if(!Number.isInteger(start)||!Number.isInteger(end)||end<start||start<=headerIndex+1||end>sheet.rows.length)throw Error('Khoảng dòng không hợp lệ.');
   const rows=previewStatement(state,sheet.rows.slice(start-1,end),d,account,d.format);
   statementReview(rows,account,{reverse:d.reverse==='on',line:start});
  }catch(err){e.target.querySelector('.error').textContent=err.message}};
 };
 draw();
}
function statementReview(rows,account,config){
 const income=state.categories.find(c=>c.type==='income')?.id||'',expense=state.categories.find(c=>c.type==='expense')?.id||'';
 const funds=[{id:'general',name:'Tiền chung'},...state.funds.filter(f=>!f.archived&&!f.target)];
 const others=state.accounts.filter(a=>!a.archived&&a.id!==account);
 modal('Kiểm tra trước khi nhập',`<div class="statement-review"><p>Tài khoản <strong>${esc(accountName(account))}</strong>. Chuyển tiền giữa các tài khoản của bạn phải chọn tài khoản đối ứng để không tính là thu chi. Chỉ nhập một phía của giao dịch chuyển nội bộ.</p>
 <label>Danh mục mặc định cho khoản thu<select id="default-income">${options(state.categories.filter(c=>c.type==='income'),income)}</select></label><label>Danh mục mặc định cho khoản chi<select id="default-expense">${options(state.categories.filter(c=>c.type==='expense'),expense)}</select></label><label>Nguồn ngân sách mặc định cho khoản chi<select id="default-fund">${options(funds,'general')}</select></label>
 <p id="import-summary" aria-live="polite"></p><p class="muted">Dòng lỗi và nghi trùng được bỏ chọn. Kiểm tra lại từng dòng trước khi xác nhận.</p>
 <div class="statement-rows">${rows.map((r,i)=>`<article class="statement-row ${r.error?'invalid':''}" data-row="${i}"><div class="plan-row"><label class="checkbox"><input class="choose-row" type="checkbox" ${r.selected?'checked':''} ${r.error||r.duplicate==='exact'?'disabled':''}>Dòng ${config.line+i}</label><strong>${r.amount?money(r.amount):'—'}</strong></div>${r.error?`<p class="error">${esc(r.error)}</p><small>${esc(r.raw)}</small>`:`<p>${r.date.split('-').reverse().join('/')} · ${r.type==='income'?'Thu':'Chi'} · ${esc(r.note)}${r.ref?'<br>Mã '+esc(r.ref):''}</p>${r.duplicate?`<p class="error">${r.duplicate==='exact'?'Trùng mã giao dịch đã có. Không nhập lại.':'Có khoản cùng ngày, loại và số tiền. Có thể đã ghi tay hoặc nhập trước đó.'}</p>${r.duplicate==='possible'?'<label class="checkbox"><input class="allow-duplicate" type="checkbox">Tôi đã kiểm tra đây là giao dịch khác</label>':''}`:''}
 <details><summary>Chọn danh mục, quỹ hoặc chuyển nội bộ</summary><label>Danh mục<select class="row-category">${options([{id:'',name:'Dùng mặc định'},...state.categories.filter(c=>c.type===r.type)])}</select></label>${r.type==='expense'?`<label>Quỹ chi<select class="row-fund">${options([{id:'',name:'Dùng mặc định'},...funds])}</select></label>`:''}<label>Tài khoản đối ứng nếu chuyển nội bộ<select class="row-counterpart">${options([{id:'',name:'Không phải chuyển nội bộ'},...others])}</select></label></details>`}</article>`).join('')}</div>
 <p id="import-error" class="error" role="alert"></p><button class="primary full" id="save-statement">Xác nhận nhập các dòng đã chọn</button><p class="muted">Mọi dòng được kiểm tra theo thứ tự ngày. Nếu một dòng làm âm tài khoản/quỹ, toàn bộ đợt nhập sẽ chưa được lưu.</p></div>`);
 const readRows=()=>rows.map((r,i)=>{const el=$(`[data-row="${i}"]`);return {...r,selected:el.querySelector('.choose-row').checked,allowDuplicate:el.querySelector('.allow-duplicate')?.checked||false,category:el.querySelector('.row-category')?.value,fund:el.querySelector('.row-fund')?.value,counterpart:el.querySelector('.row-counterpart')?.value}});
 const update=()=>{const selected=readRows().filter(r=>r.selected);$('#import-summary').textContent=`Chọn ${selected.length}/${rows.length} dòng · Thu ${money(selected.filter(r=>r.type==='income'&&!r.counterpart).reduce((a,r)=>a+r.amount,0))} · Chi ${money(selected.filter(r=>r.type==='expense'&&!r.counterpart).reduce((a,r)=>a+r.amount,0))} · ${selected.filter(r=>r.counterpart).length} chuyển nội bộ`;$('#save-statement').disabled=!selected.length};
 $('.statement-review').onchange=update;update();
 $('#save-statement').onclick=async e=>{const button=e.target;button.disabled=true;try{
  const defaults={income:$('#default-income').value,expense:$('#default-expense').value,fund:$('#default-fund').value,reverse:config.reverse};
  const selected=readRows();const n=importStatement(state,selected,account,defaults);await commit(n);$('#modal').close();toast('Đã nhập '+selected.filter(r=>r.selected).length+' giao dịch.');
 }catch(err){$('#import-error').textContent=err.message;button.disabled=false}};
}

document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-money]');if(!el)return;e.preventDefault();const a=el.dataset.money,id=el.dataset.id;
 try{
  if(a==='accounts')accountsModal();if(a==='account')accountForm(id);if(a==='account-detail')accountDetail(id);
  if(a==='account-transfer')transferAccounts();if(a==='reconcile')reconcileForm(id);if(a==='statement')statementStart(id);
  if(a==='account-flow'){$('#modal').close();filter.account=id;selectedMonth='';page='flow';render();window.scrollTo(0,0)}
  if(a==='archive-account'){
   const acc=state.accounts.find(x=>x.id===id);
   if(!acc.archived&&accountBalances(state)[id]!==0)throw Error('Chuyển hết tiền sang tài khoản khác trước khi lưu trữ.');
   confirmDialog(acc.archived?'Khôi phục tài khoản?':'Lưu trữ tài khoản?','Các giao dịch cũ được giữ nguyên.',()=>{const n=structuredClone(state);n.accounts.find(x=>x.id===id).archived=!acc.archived;return commit(n)});
  }
 }catch(err){toast(err.message)}
});
