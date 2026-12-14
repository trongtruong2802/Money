import {uid,today,changeTransaction,validate} from './core.js';
export function crc(text){let n=0xffff;for(const b of new TextEncoder().encode(text)){n^=b<<8;for(let i=0;i<8;i++)n=(n&0x8000)?(n<<1)^0x1021:n<<1;n&=0xffff}return n.toString(16).toUpperCase().padStart(4,'0')}
function fields(s){const out={};for(let i=0;i<s.length;){const h=s.slice(i,i+4);if(!/^\d{4}$/.test(h))throw Error('Cấu trúc QR không hợp lệ.');const k=h.slice(0,2),len=Number(h.slice(2));i+=4;if(k in out||i+len>s.length)throw Error('Trường QR không hợp lệ.');out[k]=s.slice(i,i+len);i+=len}return out}
export function parseQR(raw){
 const s=raw.trim();if(s.length>2048||!s.endsWith('6304'+s.slice(-4))||crc(s.slice(0,-4))!==s.slice(-4).toUpperCase())throw Error('Mã QR không phải VietQR hợp lệ hoặc đã bị lỗi.');
 const f=fields(s),bank=fields(f['38']||''),acct=fields(bank['01']||'');
 if(f['00']!=='01'||f['53']!=='704'||f['58']!=='VN'||bank['00']!=='A000000727'||bank['02']!=='QRIBFTTA'||!/^\d{6}$/.test(acct['00'])||!/^\d{1,30}$/.test(acct['01']))throw Error('Chỉ hỗ trợ VietQR chuyển khoản VND tới số tài khoản.');
 let amount='';if(f['54']!==undefined){amount=Number(f['54']);if(!/^\d+(\.0+)?$/.test(f['54'])||!Number.isSafeInteger(amount)||amount<=0)throw Error('Số tiền QR không hợp lệ.')}
 return {bank:acct['00'],account:acct['01'],amount,note:f['62']?fields(f['62'])['08']||'':''};
}
export function draft(s,data){const n=structuredClone(s),p={...data,id:uid(),status:'pending',createdAt:new Date().toISOString()};changeTransaction(n,{...p,type:'expense',date:today(),to:''});n.payments.push(p);return validate(n)}
export function resolvePayment(s,id,action,date=today()){
 const n=structuredClone(s),p=n.payments.find(x=>x.id===id);if(!p||p.status!=='pending')throw Error('Khoản thanh toán đã được xử lý.');
 if(action==='cancel'){p.status='cancelled';return validate(n)}
 if(action!=='confirm')throw Error('Thao tác không hợp lệ.');
 const done=changeTransaction(n,{type:'expense',from:p.from,to:'',amount:p.amount,category:p.category,note:p.note||'Thanh toán qua VCB',date,paymentId:p.id});
 const item=done.payments.find(x=>x.id===id);item.status='confirmed';item.transactionId=done.transactions.at(-1).id;return validate(done);
}
