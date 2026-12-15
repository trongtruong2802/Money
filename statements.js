import {today,month,changeTransaction,validate,uid} from './core.js';
const fail=msg=>{throw Error(msg)};
export function statementAmount(v,format='vi'){
 if(typeof v==='number'){if(!Number.isSafeInteger(v))fail('Số tiền phải là số nguyên VND.');return v}
 let s=String(v??'').trim().replace(/\s|₫|đ|VND/gi,'');if(s===''||s==='-')return 0;
 const neg=s.startsWith('(')&&s.endsWith(')');if(neg)s='-'+s.slice(1,-1);
 const group=format==='vi'?'.':',',decimal=format==='vi'?',':'.';
 const parts=s.split(decimal);if(parts.length>2||parts[1]&&!/^0+$/.test(parts[1]))fail('Số lẻ hoặc dấu phân cách không đúng.');
 const integer=parts[0],rx=group==='.'?/^[+-]?(\d+|\d{1,3}(\.\d{3})+)$/:/^[+-]?(\d+|\d{1,3}(,\d{3})+)$/;
 if(!rx.test(integer))fail('Số tiền không hợp lệ.');
 const n=Number(integer.split(group).join(''));if(!Number.isSafeInteger(n))fail('Số tiền quá lớn.');return n;
}
export function statementDate(v){
 let result;
 if(v instanceof Date&&!isNaN(v))result=`${v.getUTCFullYear()}-${String(v.getUTCMonth()+1).padStart(2,'0')}-${String(v.getUTCDate()).padStart(2,'0')}`;
 else if(typeof v==='number'){
  if(v<1||v>100000)fail('Ngày Excel không hợp lệ.');
  result=new Date(Date.UTC(1899,11,30)+Math.floor(v)*86400000).toISOString().slice(0,10);
 }else{
  const raw=String(v??'').trim(),iso=raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/),vn=raw.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})(?:\s.*)?$/);
  if(iso)result=iso.slice(1,4).join('-');else if(vn)result=`${vn[3]}-${vn[2].padStart(2,'0')}-${vn[1].padStart(2,'0')}`;else fail('Ngày cần có dạng ngày/tháng/năm hoặc YYYY-MM-DD.');
 }
 if(isNaN(Date.parse(result))||new Date(result+'T12:00:00Z').toISOString().slice(0,10)!==result||result>today())fail('Ngày không tồn tại hoặc ở tương lai.');return result;
}
export const normalized=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ').trim();
export function rowKey(t){return JSON.stringify([t.date,t.type,t.amount,normalized(t.note)])}
export function duplicate(s,row,account,seen=[]){
 const legs=t=>t.account===account&&['income','expense'].includes(t.type)?[t]:t.type==='account_transfer'?(t.fromAccount===account?[{...t,type:'expense'}]:t.toAccount===account?[{...t,type:'income'}]:[]):[];
 const existing=[...s.transactions.flatMap(legs),...seen];
 if(existing.some(t=>row.ref&&t.statement?.ref===row.ref))return 'exact';
 if(existing.some(t=>t.date===row.date&&t.type===row.type&&t.amount===row.amount))return 'possible';
 return '';
}
export function previewStatement(s,rows,map,account,format='vi'){
 if(!s.accounts.some(a=>a.id===account&&!a.archived))fail('Chọn tài khoản đang sử dụng.');
 if(rows.length>1000)fail('Mỗi lần nhập tối đa 1.000 dòng. Hãy chọn khoảng thời gian ngắn hơn.');
 const seen=[];
 return rows.map((cells,index)=>{
  const item={index,raw:cells.map(c=>String(c??'')).join(' · ').slice(0,400)};
  try{
   item.date=statementDate(cells[map.date]);
   let amount;
   if(map.mode==='split'){
    const debit=statementAmount(cells[map.debit],format),credit=statementAmount(cells[map.credit],format);
    if(debit<0||credit<0||debit&&credit)fail('Cột ghi nợ/ghi có phải dương và chỉ có một bên có tiền.');
    item.type=debit?'expense':'income';amount=debit||credit;
   }else{const signed=statementAmount(cells[map.amount],format);item.type=signed<0?'expense':'income';amount=Math.abs(signed)}
   if(!amount)fail('Dòng không có số tiền giao dịch.');
   item.amount=amount;item.note=String(cells[map.note]??'').trim().slice(0,200);item.ref=String(cells[map.ref]??'').trim();
   if(item.ref.length>200)fail('Mã giao dịch quá dài.');
   if(s.closings.some(c=>c.month>=month(item.date)))fail('Ngày thuộc tháng đã chốt.');
   item.key=rowKey(item);item.duplicate=duplicate(s,item,account,seen);item.selected=!item.duplicate;
   seen.push({...item,statement:{key:item.key,ref:item.ref}});
  }catch(e){item.error=e.message;item.selected=false}
  return item;
 });
}
export function importStatement(s,rows,account,defaults){
 let n=structuredClone(s),selected=rows.filter(r=>r.selected);
 if(!selected.length)fail('Chọn ít nhất một dòng để nhập.');
 if(selected.some(r=>r.error))fail('Có dòng không hợp lệ.');
 selected.sort((a,b)=>a.date.localeCompare(b.date)||(defaults.reverse?b.index-a.index:a.index-b.index));
 const seen=[];
 for(const r of selected){
  const dup=duplicate(n,r,account,seen);if(dup==='exact'||dup==='possible'&&!r.allowDuplicate)fail('Dòng '+(r.index+1)+' có thể trùng. Hãy kiểm tra và xác nhận riêng.');
  let t={date:r.date,amount:r.amount,note:r.note,account,type:r.type,from:r.type==='expense'?(r.fund||defaults.fund):'',to:r.type==='income'?'general':'',category:r.category||defaults[r.type],statement:{key:r.key,ref:r.ref}};
  if(r.counterpart){t={...t,type:'account_transfer',from:'',to:'',category:'',account:undefined,fromAccount:r.type==='expense'?account:r.counterpart,toAccount:r.type==='expense'?r.counterpart:account}}
  try{n=changeTransaction(n,t)}catch(e){fail('Dòng '+(r.index+1)+': '+e.message)}
  // The real transaction carries the account leg, so later rows are checked against n.
 }
 return validate(n);
}
