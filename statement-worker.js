importScripts('./vendor/xlsx.full.min.js');
onmessage=e=>{
 try{
  const wb=XLSX.read(e.data,{type:'array',raw:true,codepage:65001,cellDates:false,sheetRows:1052,cellFormula:false,cellHTML:false});
  if(wb.Workbook?.WBProps?.date1904)throw Error('Tệp dùng hệ ngày 1904. Hãy xuất CSV với ngày/tháng/năm để tránh sai ngày.');
  const sheets=wb.SheetNames.slice(0,20).map(name=>{
   const sheet=wb.Sheets[name],ref=XLSX.utils.decode_range(sheet['!ref']||'A1');
   if(ref.e.c>100)throw Error('Bảng có quá nhiều cột, chỉ hỗ trợ tối đa 101 cột.');
   if(sheet['!fullref']&&XLSX.utils.decode_range(sheet['!fullref']).e.r>1050)throw Error('Tệp quá nhiều dòng. Hãy xuất khoảng thời gian ngắn hơn.');
   const rows=XLSX.utils.sheet_to_json(sheet,{header:1,raw:true,defval:'',blankrows:true,range:{s:{r:0,c:0},e:ref.e}});
   return {name,rows};
  });
  postMessage({sheets});
 }catch(e){postMessage({error:e.message})}
};
