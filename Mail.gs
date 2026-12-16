// Google Apps Script lié au compte Gmail existant. Secret dans les propriétés du script.
function doPost(event){
 const output=t=>ContentService.createTextOutput(t)
 const lock=LockService.getScriptLock()
 if(!lock.tryLock(5000))return output('BUSY')
 try{
 const {payload,signature}=JSON.parse(event.postData.contents)
 const secret=PropertiesService.getScriptProperties().getProperty('MAIL_SECRET')
 if(!secret||secret.length<32)return output('NO')
 const mac=Utilities.computeHmacSha256Signature(payload,secret,Utilities.Charset.UTF_8).map(x=>('0'+(x&255).toString(16)).slice(-2)).join('')
 if(mac!==signature)return output('NO')
 const {email,code,ts,purpose}=JSON.parse(payload),cache=CacheService.getScriptCache()
 if(Math.abs(Date.now()-ts)>60000||cache.get(mac)||!/^\d{6}$/.test(code)||!/^[-a-z0-9._%+]+@[a-z0-9.-]+\.[a-z]+$/i.test(email))return output('NO')
 if(MailApp.getRemainingDailyQuota()<81)return output('LIMIT')
 cache.put(mac,'1',120)
 MailApp.sendEmail(email,purpose==='reset'?'Agora • Réinitialisation':'Agora • Inscription','Ton code de vérification Agora est '+code+'. Il expire dans 10 minutes. Ne le partage pas.')
 return output('OK')
 }finally{lock.releaseLock()}
}
