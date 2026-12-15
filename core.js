export const uid=()=>crypto.randomUUID();
export const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
export const month=(d=today())=>d.slice(0,7);
export function initial(){return {schemaVersion:4,accounts:[{id:"account-default",name:"Tài khoản ban đầu",kind:"cash",archived:false}],payments:[],bills:[],revision:0,funds:[],categories:[{id:'salary',name:'Lương & thu nhập',type:'income'},{id:'food',name:'Ăn uống',type:'expense'},{id:'travel',name:'Di chuyển',type:'expense'},{id:'shopping',name:'Mua sắm',type:'expense'},{id:'life',name:'Sinh hoạt',type:'expense'},{id:'other',name:'Khác',type:'expense'}],transactions:[],closings:[],settings:{closingDay:1,autoClose:false}}}
function assert(ok,msg){if(!ok)throw Error(msg)}
export function balances(s,until='9999-12-31'){
 const b={general:0};s.funds.forEach(f=>b[f.id]=0);
 for(const t of [...s.transactions].sort((a,b)=>a.date.localeCompare(b.date)||a.order-b.order)){
 if(t.date>until||t.type==='account_transfer')continue;
 assert(Number.isSafeInteger(t.amount)&&t.amount>0,'Số tiền phải là số nguyên VND lớn hơn 0.');
 if(t.type==='income'||t.type==='adjustment'&&t.direction==='increase')b.general+=t.amount;
 else {assert(t.from in b,'Nguồn tiền không tồn tại.');b[t.from]-=t.amount;if(t.type==='transfer'){assert(t.to in b&&t.to!==t.from,'Đích chuyển không hợp lệ.');b[t.to]+=t.amount;}}
 assert(Object.values(b).every(v=>Number.isSafeInteger(v)&&v>=0),'Giao dịch khiến số dư âm tại ngày '+t.date+'. Hãy kiểm tra cả các giao dịch sau đó.');
 }return b;
}
export function validate(s){
 if(s?.schemaVersion===1){s.schemaVersion=2;s.bills=[]}
 if(s?.schemaVersion===2){s.schemaVersion=3;s.payments=[]}
 if(s?.schemaVersion===3){
  const ids=new Set([...s.funds,...s.transactions,...s.categories,...s.bills,...s.closings,...s.payments].map(x=>x.id));
  let id='account-default';while(ids.has(id))id+='-1';
  s.accounts=[{id,name:'Tài khoản ban đầu',kind:'cash',archived:false}];
  for(const t of s.transactions)if(['income','expense'].includes(t.type))t.account=id;
  s.schemaVersion=4;
 }
 assert(s&&s.schemaVersion===4,'Phiên bản sao lưu không được hỗ trợ.');
 for(const k of ['accounts','payments','bills','funds','categories','transactions','closings'])assert(Array.isArray(s[k]),'Tệp thiếu '+k);
 assert(s.settings&&Number.isInteger(s.settings.closingDay)&&s.settings.closingDay>=1&&s.settings.closingDay<=28&&typeof s.settings.autoClose==='boolean','Thiết lập không hợp lệ.');
 const ids=new Set();for(const x of [...s.accounts,...s.payments,...s.bills,...s.funds,...s.categories,...s.transactions,...s.closings]){assert(typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x.id)&&!ids.has(x.id)&&!['general','__proto__','constructor','prototype'].includes(x.id),'ID trùng hoặc không hợp lệ.');ids.add(x.id)}
 for(const f of s.funds)assert(typeof f.name==='string'&&f.name.trim()&&typeof f.color==='string'&&/^#[a-f0-9]{6}$/i.test(f.color)&&typeof f.icon==='string'&&typeof f.archived==='boolean','Quỹ không hợp lệ.');
 for(const c of s.categories)assert(typeof c.name==='string'&&c.name.trim()&&['income','expense'].includes(c.type),'Danh mục không hợp lệ.');
 for(const t of s.transactions){assert(['income','expense','transfer','account_transfer','adjustment'].includes(t.type)&&typeof t.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t.date)&&!isNaN(Date.parse(t.date))&&new Date(t.date+'T12:00:00Z').toISOString().slice(0,10)===t.date&&t.date<=today()&&Number.isSafeInteger(t.order)&&t.order>0,'Giao dịch có loại hoặc ngày không hợp lệ.');assert(typeof t.note==='string','Ghi chú không hợp lệ.');if(['income','expense'].includes(t.type))assert(s.categories.some(c=>c.id===t.category&&c.type===t.type),'Danh mục không khớp.');if(t.type==='income')assert(t.to==='general','Thu nhập phải vào tiền chung.');if(t.type==='transfer')assert((t.from==='general')!==(t.to==='general'),'Chỉ chuyển giữa tiền chung và quỹ.');}
 assert(new Set(s.transactions.map(t=>t.order)).size===s.transactions.length,'Thứ tự giao dịch bị trùng.');
 const closed=new Set();for(const c of s.closings){assert(/^\d{4}-(0[1-9]|1[0-2])$/.test(c.month)&&c.month<=month()&&!closed.has(c.month)&&typeof c.createdAt==='string'&&!isNaN(Date.parse(c.createdAt))&&Array.isArray(c.items),'Lịch sử chốt không hợp lệ.');closed.add(c.month);for(const i of c.items)assert(s.transactions.some(t=>t.closingId===c.id&&t.type==='transfer'&&t.from===i.fundId&&t.to==='general'&&t.amount===i.amount&&month(t.date)===c.month),'Thiếu giao dịch chốt tháng.');}
 for(const t of s.transactions)if(t.closingId)assert(s.closings.some(c=>c.id===t.closingId&&c.items.some(i=>i.fundId===t.from&&i.amount===t.amount)),'Giao dịch chốt không khớp.');
 validateAccounts(s);validatePayments(s);validatePlans(s);const finalBalances=balances(s);assert(Number.isSafeInteger(Object.values(finalBalances).reduce((a,v)=>a+v,0)),'Tổng số tiền vượt giới hạn an toàn.');return s;
}
export function changeTransaction(s,t,id){const n=structuredClone(s);const old=n.transactions.find(x=>x.id===id);assert(!old?.closingId,'Không sửa hoặc xóa giao dịch chốt tháng.');const locked=d=>n.closings.some(c=>month(d)<=c.month);assert(!old||!locked(old.date),'Tháng đã chốt được khóa để bảo toàn lịch sử.');if(t){t={...t};if(['income','expense','adjustment'].includes(t.type))t.account=t.account||old?.account||n.accounts.find(a=>!a.archived)?.id;assert(!locked(t.date),'Không ghi vào tháng đã chốt.');for(const k of ['account','fromAccount','toAccount'])if(t[k])assert(n.accounts.some(a=>a.id===t[k]&&(!a.archived||old?.[k]===a.id)),'Tài khoản đã lưu trữ hoặc không tồn tại.');for(const k of ['from','to'])if(t[k]&&t[k]!=='general')assert(n.funds.some(f=>f.id===t[k]&&(!f.archived||old?.[k]===f.id)),'Quỹ đã lưu trữ.');if(old?.billId)assert(month(old.date)===month(t.date),'Chỉ đổi ngày trong cùng tháng thanh toán.');const item={...t,...(old?.statement?{statement:old.statement}:{}),...(old?.billId?{billId:old.billId}:{}),id:id||uid(),order:old?.order??Math.max(0,...n.transactions.map(x=>x.order))+1};if(old)n.transactions[n.transactions.indexOf(old)]=item;else n.transactions.push(item);}else n.transactions=n.transactions.filter(x=>x.id!==id);return validate(n)}
export function endOfMonth(m){const [y,n]=m.split('-').map(Number);return `${m}-${new Date(y,n,0).getDate()}`}
export function closePreview(s,m){assert(/^\d{4}-(0[1-9]|1[0-2])$/.test(m)&&m<=month(),'Tháng chốt không hợp lệ.');assert(!s.closings.some(c=>c.month>=m),'Tháng đã chốt hoặc nằm trước tháng đã khóa.');const b=balances(s,endOfMonth(m));return s.funds.filter(f=>!f.target).map(f=>({fundId:f.id,amount:b[f.id]})).filter(x=>x.amount>0)}
export function closeMonth(s,m){const items=closePreview(s,m),n=structuredClone(s),id=uid();let order=Math.max(0,...n.transactions.map(t=>t.order));for(const i of items)n.transactions.push({id:uid(),type:'transfer',from:i.fundId,to:'general',amount:i.amount,date:m===month()?today():endOfMonth(m),order:++order,note:'Chốt tháng '+m,category:'',closingId:id});n.closings.push({id,month:m,createdAt:new Date().toISOString(),items});return validate(n)}
export function autoClose(s,date=today()){if(!s.settings.autoClose||Number(date.slice(8))<s.settings.closingDay)return s;const first=[...s.transactions].sort((a,b)=>a.date.localeCompare(b.date))[0];if(!first)return s;let m=month(first.date),n=s;while(m<month(date)){if(!n.closings.some(c=>c.month>=m))n=closeMonth(n,m);const [y,mo]=m.split('-').map(Number);m=mo===12?`${y+1}-01`:`${y}-${String(mo+1).padStart(2,'0')}`;}return n}
export function report(s,m){const ts=s.transactions.filter(t=>month(t.date)===m);const sum=type=>ts.filter(t=>t.type===type).reduce((a,t)=>a+t.amount,0);return {income:sum('income'),expense:sum('expense'),transactions:ts}}


export function parseMoney(value) {
  const raw=String(value).trim().toLowerCase().replace(/\s+/g,'');
  const short=raw.match(/^(\d+)(tr|k)(\d*)$/);
  let n;
  if(short){
    const digits=short[2]==='tr'?6:3;
    assert(short[3].length<=digits,'Quá nhiều chữ số sau đơn vị.');
    n=Number(short[1]+short[3].padEnd(digits,'0'));
  }else if(/^\d+$|^\d{1,3}(\.\d{3})+$/.test(raw)){
    n=Number(raw.replaceAll('.',''));
  }
  assert(Number.isSafeInteger(n)&&n>0,'Nhập số tiền dương, ví dụ 35000, 35k hoặc 1tr5.');
  return n;
}

export function billsFor(s,m=month()){
  const last=Number(endOfMonth(m).slice(-2));
  return s.bills.filter(x=>x.start<=m && (!x.stop||x.stop>m)).map(x=>({
    ...x, due:m+'-'+String(Math.min(last,x.day)).padStart(2,'0'),
    paid:s.transactions.find(t=>t.billId===x.id && month(t.date)===m)
  })).sort((a,b)=>a.due.localeCompare(b.due));
}

function validatePlans(s){
  const paid=new Set();
  for(const f of s.funds)if(f.target!==undefined)
    assert(Number.isSafeInteger(f.target)&&f.target>0,'Mục tiêu tiết kiệm không hợp lệ.');
  for(const b of s.bills){
    assert(typeof b.name==='string'&&b.name.trim()&&Number.isSafeInteger(b.amount)&&b.amount>0
      &&Number.isInteger(b.day)&&b.day>=1&&b.day<=31
      &&typeof b.start==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(b.start)
      &&(b.stop===undefined||typeof b.stop==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(b.stop)&&b.stop>=b.start)
      &&s.categories.some(c=>c.id===b.category&&c.type==='expense'),'Khoản cố định không hợp lệ.');
  }
  for(const t of s.transactions){
    if(t.type==='expense')assert(!s.funds.some(f=>f.id===t.from&&f.target),'Hãy rút tiết kiệm về tiền chung trước khi chi.');
    if(t.billId!==undefined){
      const key=t.billId+':'+month(t.date);
      assert(t.type==='expense'&&t.from==='general'&&s.bills.some(b=>b.id===t.billId&&b.start<=month(t.date)),'Khoản cố định phải chi từ tiền chung.');
      assert(!paid.has(key),'Khoản này đã được ghi chi trong tháng.');
      paid.add(key);
    }
  }
}

export function daily(s,date=today()){
  const m=month(date), days=Number(endOfMonth(m).slice(-2))-Number(date.slice(-2))+1;
  const b=balances(s,date), pending=billsFor(s,m).filter(x=>!x.paid);
  const reserve=pending.reduce((a,x)=>a+x.amount,0);
  const spent=s.transactions.filter(t=>t.date===date&&t.type==='expense'&&!t.billId);
  const rows=['general',...s.funds.filter(f=>!f.target&&!f.archived).map(f=>f.id)].map(id=>{
    const used=spent.filter(t=>t.from===id).reduce((a,t)=>a+t.amount,0);
    const available=b[id]-(id==='general'?reserve:0);
    const limit=Math.max(0,Math.floor((available+used)/days));
    return {id,used,limit,left:Math.max(0,limit-used)};
  });
  const sum=k=>rows.reduce((a,x)=>a+x[k],0);
  return {days,rows,reserve,pending,shortfall:Math.max(0,reserve-b.general),used:sum('used'),left:sum('left'),limit:sum('limit')};
}

export function habits(s,m,date=today()){
  const [year,num]=m.split('-').map(Number);
  const prev=num===1?(year-1)+'-12':year+'-'+String(num-1).padStart(2,'0');
  const elapsed=m===month(date)?Number(date.slice(-2)):Number(endOfMonth(m).slice(-2));
  const days=Math.min(elapsed,Number(endOfMonth(prev).slice(-2)));
  const expenses=period=>s.transactions.filter(t=>t.type==='expense'&&month(t.date)===period);
  const list=expenses(m), prior=expenses(prev);
  const sum=ts=>ts.reduce((a,t)=>a+t.amount,0);
  const comparable=ts=>ts.filter(t=>Number(t.date.slice(-2))<=days);
  const groups=new Map();
  for(const t of list){
    const g=groups.get(t.category)||{id:t.category,count:0,total:0};
    g.count++;g.total+=t.amount;groups.set(t.category,g);
  }
  return {count:list.length,average:Math.round(sum(list)/elapsed),days,
    diff:comparable(prior).length?sum(comparable(list))-sum(comparable(prior)):null,
    categories:[...groups.values()].sort((a,b)=>b.total-a.total)};
}

function validatePayments(s){
 for(const p of s.payments){
  assert(['pending','confirmed','cancelled'].includes(p.status)&&typeof p.bank==='string'&&/^\d{6}$/.test(p.bank)&&typeof p.account==='string'&&/^\d{1,30}$/.test(p.account)&&Number.isSafeInteger(p.amount)&&p.amount>0&&typeof p.note==='string'&&typeof p.createdAt==='string'&&!isNaN(Date.parse(p.createdAt)),'Khoản chờ thanh toán không hợp lệ.');
  assert((p.from==='general'||s.funds.some(f=>f.id===p.from))&&s.categories.some(c=>c.id===p.category&&c.type==='expense'),'Nguồn hoặc danh mục thanh toán không hợp lệ.');
 }
 const used=new Set();for(const t of s.transactions)if(t.paymentId){assert(s.payments.some(p=>p.id===t.paymentId)&&!used.has(t.paymentId),'Giao dịch thanh toán bị trùng hoặc mất liên kết.');used.add(t.paymentId)}
}

export function accountBalances(s,until='9999-12-31'){
 const b=Object.fromEntries(s.accounts.map(a=>[a.id,0]));
 for(const t of [...s.transactions].sort((a,b)=>a.date.localeCompare(b.date)||a.order-b.order)){
  if(t.date>until||t.type==='transfer')continue;
  assert(Number.isSafeInteger(t.amount)&&t.amount>0,'Số tiền tài khoản không hợp lệ.');
  if(t.type==='account_transfer'){
   assert(Object.hasOwn(b,t.fromAccount)&&Object.hasOwn(b,t.toAccount)&&t.fromAccount!==t.toAccount,'Chọn hai tài khoản khác nhau.');
   b[t.fromAccount]-=t.amount;b[t.toAccount]+=t.amount;
  }else{
   assert(Object.hasOwn(b,t.account),'Tài khoản giao dịch không tồn tại.');
   b[t.account]+=(t.type==='income'||t.type==='adjustment'&&t.direction==='increase'?1:-1)*t.amount;
  }
  assert(Object.values(b).every(v=>Number.isSafeInteger(v)&&v>=0),'Tài khoản không đủ tiền tại ngày '+t.date+'. Kiểm tra số dư đầu kỳ và giao dịch về sau.');
 }
 return b;
}
function validateAccounts(s){
 assert(s.accounts.length>0&&s.accounts.some(a=>!a.archived),'Cần ít nhất một tài khoản đang sử dụng.');
 for(const a of s.accounts)assert(typeof a.name==='string'&&a.name.trim()&&a.name.length<=60&&['cash','bank','wallet'].includes(a.kind)&&typeof a.archived==='boolean','Tài khoản không hợp lệ.');
 for(const t of s.transactions){
  if(t.type==='adjustment')assert(['increase','decrease'].includes(t.direction),'Chiều điều chỉnh không hợp lệ.');
  if(t.statement!==undefined)assert(typeof t.statement==='object'&&t.statement&&typeof t.statement.key==='string'&&t.statement.key.length<=500&&typeof t.statement.ref==='string'&&t.statement.ref.length<=200,'Thông tin nhập sao kê không hợp lệ.');
 }
 const sum=b=>Object.values(b).reduce((a,v)=>a+v,0);
 assert(sum(accountBalances(s))===sum(balances(s)),'Tổng tài khoản và tổng ngân sách không khớp.');
 if(s.settings.lastBackupAt!==undefined)assert(typeof s.settings.lastBackupAt==='string'&&!isNaN(Date.parse(s.settings.lastBackupAt)),'Thời điểm sao lưu không hợp lệ.');
}
export function reconcile(s,{account,actual,date=today(),from='general',note=''}){
 assert(Number.isSafeInteger(actual)&&actual>=0,'Số dư thực tế phải là số nguyên VND từ 0.');
 const current=accountBalances(s,date)[account];assert(current!==undefined,'Tài khoản không tồn tại.');
 const delta=actual-current;assert(delta!==0,'Số dư đã khớp, không cần điều chỉnh.');
 return changeTransaction(s,{type:'adjustment',direction:delta>0?'increase':'decrease',amount:Math.abs(delta),account,from:delta<0?from:'',to:'',category:'',date,note:note||'Điều chỉnh sau đối chiếu'});
}
export function backupStatus(s,now=new Date()){
 const last=s.settings.lastBackupAt;
 const days=last?Math.max(0,Math.floor((now-new Date(last))/86400000)):null;
 return {last,days,due:(s.transactions.length>0||s.funds.length>0||s.bills.length>0)&&(days===null||days>=7)};
}
