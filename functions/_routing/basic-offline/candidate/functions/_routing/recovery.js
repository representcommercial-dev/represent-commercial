export function phone(value){let p=String(value||'').replace(/\D/g,'');if(/^0[2-478]\d{8}$/.test(p))p='61'+p.slice(1);return p?'+'+p:'';}
