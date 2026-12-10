export const uid=()=>crypto.randomUUID();
export const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
export const month=(d=today())=>d.slice(0,7);
export function initial(){return {schemaVersion:1,revision:0,funds:[],categories:[{id:'salary',name:'Lương & thu nhập',type:'income'},{id:'food',name:'Ăn uống',type:'expense'},{id:'travel',name:'Di chuyển',type:'expense'},{id:'shopping',name:'Mua sắm',type:'expense'},{id:'life',name:'Sinh hoạt',type:'expense'},{id:'other',name:'Khác',type:'expense'}],transactions:[],closings:[],settings:{closingDay:1,autoClose:false}}}
function assert(ok,msg){if(!ok)throw Error(msg)}
export function balances(s,until='9999-12-31'){
 const b={general:0};s.funds.forEach(f=>b[f.id]=0);
 for(const t of [...s.transactions].sort((a,b)=>a.date.localeCompare(b.date)||a.order-b.order)){
 if(t.date>until)continue;
 assert(Number.isSafeInteger(t.amount)&&t.amount>0,'Số tiền phải là số nguyên VND lớn hơn 0.');
 if(t.type==='income')b.general+=t.amount;
 else {assert(t.from in b,'Nguồn tiền không tồn tại.');b[t.from]-=t.amount;if(t.type==='transfer'){assert(t.to in b&&t.to!==t.from,'Đích chuyển không hợp lệ.');b[t.to]+=t.amount;}}
 assert(Object.values(b).every(v=>Number.isSafeInteger(v)&&v>=0),'Giao dịch khiến số dư âm tại ngày '+t.date+'. Hãy kiểm tra cả các giao dịch sau đó.');
 }return b;
}
export function validate(s){
 assert(s&&s.schemaVersion===1,'Phiên bản sao lưu không được hỗ trợ.');
 for(const k of ['funds','categories','transactions','closings'])assert(Array.isArray(s[k]),'Tệp thiếu '+k);
 assert(s.settings&&Number.isInteger(s.settings.closingDay)&&s.settings.closingDay>=1&&s.settings.closingDay<=28&&typeof s.settings.autoClose==='boolean','Thiết lập không hợp lệ.');
 const ids=new Set();for(const x of [...s.funds,...s.categories,...s.transactions,...s.closings]){assert(typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x.id)&&!ids.has(x.id)&&!['general','__proto__','constructor','prototype'].includes(x.id),'ID trùng hoặc không hợp lệ.');ids.add(x.id)}
 for(const f of s.funds)assert(typeof f.name==='string'&&f.name.trim()&&typeof f.color==='string'&&/^#[a-f0-9]{6}$/i.test(f.color)&&typeof f.icon==='string'&&typeof f.archived==='boolean','Quỹ không hợp lệ.');
 for(const c of s.categories)assert(typeof c.name==='string'&&c.name.trim()&&['income','expense'].includes(c.type),'Danh mục không hợp lệ.');
 for(const t of s.transactions){assert(['income','expense','transfer'].includes(t.type)&&typeof t.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t.date)&&!isNaN(Date.parse(t.date))&&new Date(t.date+'T12:00:00Z').toISOString().slice(0,10)===t.date&&t.date<=today()&&Number.isSafeInteger(t.order)&&t.order>0,'Giao dịch có loại hoặc ngày không hợp lệ.');assert(typeof t.note==='string','Ghi chú không hợp lệ.');if(t.type!=='transfer')assert(s.categories.some(c=>c.id===t.category&&c.type===t.type),'Danh mục không khớp.');if(t.type==='income')assert(t.to==='general','Thu nhập phải vào tiền chung.');if(t.type==='transfer')assert((t.from==='general')!==(t.to==='general'),'Chỉ chuyển giữa tiền chung và quỹ.');}
 assert(new Set(s.transactions.map(t=>t.order)).size===s.transactions.length,'Thứ tự giao dịch bị trùng.');
 const closed=new Set();for(const c of s.closings){assert(/^\d{4}-(0[1-9]|1[0-2])$/.test(c.month)&&c.month<=month()&&!closed.has(c.month)&&typeof c.createdAt==='string'&&!isNaN(Date.parse(c.createdAt))&&Array.isArray(c.items),'Lịch sử chốt không hợp lệ.');closed.add(c.month);for(const i of c.items)assert(s.transactions.some(t=>t.closingId===c.id&&t.type==='transfer'&&t.from===i.fundId&&t.to==='general'&&t.amount===i.amount&&month(t.date)===c.month),'Thiếu giao dịch chốt tháng.');}
 for(const t of s.transactions)if(t.closingId)assert(s.closings.some(c=>c.id===t.closingId&&c.items.some(i=>i.fundId===t.from&&i.amount===t.amount)),'Giao dịch chốt không khớp.');
 const finalBalances=balances(s);assert(Number.isSafeInteger(Object.values(finalBalances).reduce((a,v)=>a+v,0)),'T?ng s? ti?n v??t gi?i h?n an to?n.');return s;
}
export function changeTransaction(s,t,id){const n=structuredClone(s);const old=n.transactions.find(x=>x.id===id);assert(!old?.closingId,'Không sửa hoặc xóa giao dịch chốt tháng.');const locked=d=>n.closings.some(c=>month(d)<=c.month);assert(!old||!locked(old.date),'Tháng đã chốt được khóa để bảo toàn lịch sử.');if(t){assert(!locked(t.date),'Không ghi vào tháng đã chốt.');for(const k of ['from','to'])if(t[k]&&t[k]!=='general')assert(n.funds.some(f=>f.id===t[k]&&(!f.archived||old?.[k]===f.id)),'Quỹ đã lưu trữ.');const item={...t,id:id||uid(),order:old?.order??Math.max(0,...n.transactions.map(x=>x.order))+1};if(old)n.transactions[n.transactions.indexOf(old)]=item;else n.transactions.push(item);}else n.transactions=n.transactions.filter(x=>x.id!==id);return validate(n)}
export function endOfMonth(m){const [y,n]=m.split('-').map(Number);return `${m}-${new Date(y,n,0).getDate()}`}
export function closePreview(s,m){assert(/^\d{4}-(0[1-9]|1[0-2])$/.test(m)&&m<=month(),'Tháng chốt không hợp lệ.');assert(!s.closings.some(c=>c.month>=m),'Tháng đã chốt hoặc nằm trước tháng đã khóa.');const b=balances(s,endOfMonth(m));return s.funds.map(f=>({fundId:f.id,amount:b[f.id]})).filter(x=>x.amount>0)}
export function closeMonth(s,m){const items=closePreview(s,m),n=structuredClone(s),id=uid();let order=Math.max(0,...n.transactions.map(t=>t.order));for(const i of items)n.transactions.push({id:uid(),type:'transfer',from:i.fundId,to:'general',amount:i.amount,date:m===month()?today():endOfMonth(m),order:++order,note:'Chốt tháng '+m,category:'',closingId:id});n.closings.push({id,month:m,createdAt:new Date().toISOString(),items});return validate(n)}
export function autoClose(s,date=today()){if(!s.settings.autoClose||Number(date.slice(8))<s.settings.closingDay)return s;const first=[...s.transactions].sort((a,b)=>a.date.localeCompare(b.date))[0];if(!first)return s;let m=month(first.date),n=s;while(m<month(date)){if(!n.closings.some(c=>c.month>=m))n=closeMonth(n,m);const [y,mo]=m.split('-').map(Number);m=mo===12?`${y+1}-01`:`${y}-${String(mo+1).padStart(2,'0')}`;}return n}
export function report(s,m){const ts=s.transactions.filter(t=>month(t.date)===m);const sum=type=>ts.filter(t=>t.type===type).reduce((a,t)=>a+t.amount,0);return {income:sum('income'),expense:sum('expense'),transactions:ts}}
