(function () {
  'use strict';
  function returnDetails(search) {
    const params=new URLSearchParams(search);
    const capture=params.get('tx') || params.get('txn_id') || params.get('transaction_id');
    const order=params.get('token') || params.get('order_id');
    return {reference:capture || order || '',kind:capture?'capture':'order',email:params.get('payer_email') || params.get('email') || ''};
  }
  function validDetails(value) {
    return value?.merchant_id===5902327336 && /^[A-Z0-9]{10,32}$/.test(value.order_id || '')
      && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email || '')
      && /^[A-Z]{2}$/.test(value.delivery_country || '') && value.delivery_country!=='ZZ'
      && /^\d{4}-\d{2}-\d{2}$/.test(value.estimated_delivery_date || '');
  }
  if(typeof module!=='undefined' && module.exports) {module.exports={returnDetails,validDetails};return;}
  const returned=returnDetails(location.search);
  // Avoid exposing return parameters in subsequent navigation or referrers.
  if(location.search) history.replaceState(null,'',location.pathname+location.hash);
  function ready() {
    const form=document.querySelector('[data-google-review-form]');if(!form)return;
    const status=document.querySelector('[data-google-review-status]');
    if(returned.reference) {
      form.elements.reference.value=returned.reference;
      form.elements.kind.value=returned.kind;
      form.querySelector('[data-google-review-reference-fields]').hidden=true;
      form.querySelector('[data-google-review-help]').textContent='Bitte bestätige die bei PayPal verwendete E-Mail-Adresse.';
    }
    if(returned.email)form.elements.email.value=returned.email;
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(!form.reportValidity())return;
      const button=form.querySelector('button[type="submit"]');button.disabled=true;
      status.textContent='Deine Bestellung wird geprüft …';
      try {
        const response=await fetch('https://paypal-papierkram-worker.ehive.workers.dev/google-reviews/verify',{
          method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',
          body:JSON.stringify({reference:form.elements.reference.value,kind:form.elements.kind.value,
            email:form.elements.email.value,consent:form.elements.consent.checked}),signal:AbortSignal.timeout(35000)
        });
        const result=await response.json();
        if(!response.ok || !result.verified || !validDetails(result.details)) throw new Error(result.error || 'Die Bestellung konnte nicht geprüft werden.');
        const details=result.details;
        window.___gcfg={lang:'de'};
        window.renderGoogleReviewOptIn=function(){
          if(!window.gapi?.load){status.textContent='Die Google-Abfrage konnte nicht geladen werden. Bitte versuche es später erneut.';button.disabled=false;return;}
          window.gapi.load('surveyoptin',function(){
            window.gapi.surveyoptin.render(details);
            form.hidden=true;
            status.textContent='Google fragt dich jetzt, ob du eine Bewertungsumfrage per E-Mail erhalten möchtest. Die Teilnahme ist freiwillig.';
          });
        };
        const script=document.createElement('script');
        script.src='https://apis.google.com/js/platform.js?onload=renderGoogleReviewOptIn';script.async=true;script.defer=true;
        script.onerror=function(){status.textContent='Google konnte nicht geladen werden. Deine Bestellung ist davon nicht betroffen.';button.disabled=false;};
        document.body.appendChild(script);
      }catch(error){
        status.textContent=error.message || 'Die Anfrage ist gerade nicht möglich.';
        form.querySelector('[data-google-review-reference-fields]').hidden=false;
        button.disabled=false;
      }
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready);else ready();
})();
