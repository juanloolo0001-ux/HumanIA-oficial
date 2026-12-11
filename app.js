const $ = (s) => document.querySelector(s);
const form = $('#composer'), question = $('#question'), messages = $('#messages');
const imageInput = $('#imageInput'), previewWrap = $('#previewWrap'), preview = $('#preview');
let imageData = null, busy = false;

function addMessage(text, role, extraClass='') {
  const node = document.createElement('div');
  node.className = `message ${role} ${extraClass}`;
  const label = document.createElement('span');
  label.className = 'label';
  label.textContent = role === 'user' ? 'Tú' : 'HumanIA';
  const content = document.createElement('div');
  content.textContent = text;
  node.append(label, content);
  messages.appendChild(node);
  node.scrollIntoView({behavior:'smooth', block:'end'});
  return content;
}
function fitTextarea(){ question.style.height='auto'; question.style.height=Math.min(question.scrollHeight,160)+'px'; }
question.addEventListener('input',fitTextarea);
document.querySelectorAll('[data-prompt]').forEach(btn=>btn.addEventListener('click',()=>{question.value=btn.dataset.prompt;question.focus();fitTextarea()}));
$('#newChat').addEventListener('click',()=>{messages.replaceChildren();question.value='';imageData=null;imageInput.value='';previewWrap.classList.add('hidden');fitTextarea();question.focus()});
imageInput.addEventListener('change',()=>{
  const file=imageInput.files?.[0]; if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){alert('Elige una imagen JPG, PNG o WEBP.');imageInput.value='';return;}
  if(file.size>4*1024*1024){alert('La imagen debe pesar menos de 4 MB.');imageInput.value='';return;}
  const reader=new FileReader();reader.onload=()=>{imageData=reader.result;preview.src=imageData;previewWrap.classList.remove('hidden')};reader.readAsDataURL(file);
});
$('#removeImage').addEventListener('click',()=>{imageData=null;imageInput.value='';previewWrap.classList.add('hidden')});

form.addEventListener('submit',async e=>{
  e.preventDefault(); if(busy)return;
  const text=question.value.trim(); if(!text&&!imageData){alert('Escribe una pregunta o adjunta una imagen.');return;}
  busy=true;$('#send').disabled=true;
  const userText=text || 'Analiza la imagen adjunta y ayúdame a comprenderla.';
  addMessage(userText+(imageData?'\\n📷 Imagen adjunta':''),'user');
  question.value='';fitTextarea();
  const answerNode=addMessage('HumanIA está pensando…','ai','loading');
  const payload={question:text,mode:$('#mode').value,level:$('#level').value,tone:$('#tone').value,image:imageData};
  imageData=null;imageInput.value='';previewWrap.classList.add('hidden');
  try{
    const response=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||`Error ${response.status}`);
    answerNode.textContent=data.answer||'No recibí una respuesta.';
    answerNode.parentElement.classList.remove('loading');
  }catch(err){
    answerNode.textContent='No pude conectar con HumanIA. '+(err.message||'Revisa la configuración del servidor.');
    answerNode.parentElement.classList.remove('loading');
  }finally{busy=false;$('#send').disabled=false;question.focus()}
});
