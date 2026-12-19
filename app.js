const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const root = document.documentElement
root.classList.add('js')
const theme = $('#theme')
const scheme = matchMedia('(prefers-color-scheme: dark)')
let preference
try { preference = localStorage.theme } catch {}
function paint(){
  root.dataset.theme = preference || (scheme.matches ? 'dark' : 'light')
  theme.setAttribute('aria-pressed', root.dataset.theme === 'dark')
}
paint()
scheme.onchange = paint
theme.hidden = false
theme.onclick = () => {
  preference = root.dataset.theme === 'dark' ? 'light' : 'dark'
  try { localStorage.theme = preference } catch {}
  paint()
}
const menu = $('#menu')
menu.onclick = () => menu.setAttribute('aria-expanded', menu.ariaExpanded !== 'true')
document.onkeydown = e => {
  if(e.key === 'Escape' && menu.ariaExpanded === 'true'){
    menu.click()
    menu.focus()
  }
}
function track(type,source,example){
  document.dispatchEvent(new CustomEvent('portfolio',{detail:{type,source,example}}))
}
function highlight(){
  const progress = 1 - $('#flow').getBoundingClientRect().top / innerHeight
  all('#flow b').forEach((b,i)=>b.classList.toggle('current',i === (progress<.35?0:progress<.6?1:2)))
}
const motion = matchMedia('(prefers-reduced-motion: no-preference)')
const art = $('.art')
let frame = 0
function updateScene(){
  frame = 0
  highlight()
  if(motion.matches){
    const drift = Math.min(105, Math.max(0, scrollY) * .24)
    art.style.setProperty('--drift', drift + 'px')
  }
}
function requestScene(){
  if(!frame) frame = requestAnimationFrame(updateScene)
}
addEventListener('scroll',requestScene,{passive:true})
addEventListener('resize',requestScene)
motion.addEventListener('change',requestScene)
requestScene()

// Content stays visible without JavaScript or an observer. Reveal only once.
if(motion.matches && 'IntersectionObserver' in window){
  const reveals = new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting) continue
      const el = entry.target
      reveals.unobserve(el)
      if(!motion.matches || el.matches(':focus-within')) continue
      el.classList.add('arriving')
      const clear = e=>{
        if(e.target !== el || e.animationName !== 'arrive') return
        el.classList.remove('arriving')
        el.removeEventListener('animationend',clear)
        el.removeEventListener('animationcancel',clear)
      }
      el.addEventListener('animationend',clear)
      el.addEventListener('animationcancel',clear)
    }
  })
  all('main > section:not(#top), #top > div, footer').forEach(el=>reveals.observe(el))
}
for(const details of all('#work details')){
  details.ontoggle = () => {
    details.querySelector('summary').setAttribute('aria-expanded',details.open)
    if(details.open) track('open','work',details.parentElement.id)
    highlight()
  }
}
const answer = $('#answer')
const original = answer.textContent
function schedule(busy){
  $('#busy').setAttribute('aria-pressed',busy)
  $('#free').setAttribute('aria-pressed',!busy)
  answer.textContent = busy ? 'В четверг после 18:00 свободных мест нет. Посмотреть другой день?' : original
  $('table').classList.toggle('busy',busy)
  all('tr+tr td').forEach(cell => cell.textContent = busy ? 'Занято' : 'Свободно')
}
$('#free').onclick = () => schedule(false)
$('#busy').onclick = () => schedule(true)
$('#modes').hidden = false
let step
function show(index){
  step = index
  all('.step').forEach((el,i)=>el.hidden = i !== step)
  all('#steps b').forEach((b,i)=>b.classList.toggle('current',i===step))
  $('#skip').hidden = step===2
  $('#back').hidden = $('#restart').hidden = !step
  if(!step){
    schedule(false)
    $('#source').open = false
  }
  if(step===2) track('demo_complete','demo')
}
show(0)
all('.next').forEach(button=>button.onclick=()=>{
  if(!step) track('demo_start','demo')
  show(step+1)
})
$('#skip').onclick=()=>{track('demo_start','demo');schedule(false);show(2)}
$('#restart').onclick=()=>show(0)
$('#back').onclick=()=>show(step-1)

const form = $('form')
const task = $('[name=task]')
const {contact,source,id} = form?.elements ?? {}
const submit = $('[type=submit]')
const statusText = $('[role=status]')
const topic = 'Подбор времени для записи'
const add = $('#add')
add.onclick = () => {
  if(task.value.length+topic.length+1>2000){
    statusText.textContent='Сократите описание, чтобы добавить тему демо.'
    task.focus()
    return
  }
  task.value += '\n'+topic
  add.hidden = true
}
for(const link of all('a[href^="#"]')){
  link.onclick = () => {
    menu.setAttribute('aria-expanded',false)
    if(['#site','#app'].includes(link.hash)) $(link.hash+' details').open=true
    if(link.hash !== '#contact') return
    const origin = link.closest('section')?.id || 'header'
    if(source) source.value = origin
    track('contact',origin)
    if(origin==='demo' && !task.readOnly){
      if(!task.value.trim()) task.value = topic
      add.hidden = task.value.includes(topic)
    }
  }
}
if (!form) {
  const copy = $('#copy')
  copy.hidden = false
  copy.onclick = async () => {
    if (!task.value.trim()) {
      task.focus()
      statusText.textContent = 'Сначала опишите задачу.'
      return
    }
    try {
      await navigator.clipboard.writeText(task.value)
      statusText.textContent = 'Описание скопировано. Его можно вставить в сообщение.'
    } catch {
      task.select()
      statusText.textContent = 'Скопируйте выделенный текст вручную.'
    }
  }
} else setupLeadForm()

function setupLeadForm(){
form.noValidate = true
form.addEventListener('input',()=>track('form_start',source.value),{once:true})
function error(message,field){
  statusText.textContent = message
  track('form_error',source.value)
  if(field) form.elements[field].focus()
}
function nextId(){
  if(crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2,'0')).join('')
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')
}
form.onsubmit = async event => {
  event.preventDefault()
  if(submit.disabled) return
  if(!task.value.trim()) return error('Опишите задачу','task')
  if(!/^(@[a-z0-9_]{5,32}|[^\s@]+@[^\s@]+\.[^\s@]+)$/i.test(contact.value.trim())) return error('Укажите email или Telegram в формате @username','contact')
  submit.disabled = add.disabled = task.readOnly = contact.readOnly = true
  submit.textContent = 'Отправляем…'
  let retry = false
  try {
    const response = await fetch(form.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form))),signal:AbortSignal.timeout(15000)})
    const data = await response.json()
    if(!response.ok || !data.ok) return error(data.error,data.field)
    track('form_success',source.value)
    form.reset()
    id.value = nextId()
    add.hidden = true
    statusText.textContent = 'Заявка получена. Я свяжусь с вами по указанному контакту, чтобы уточнить задачу.'
  } catch {
    const alternative = $('a[href^="mailto:"]') ? ' или напишите на почту' : ''
    error('Не удалось подтвердить отправку. Повторите попытку'+alternative+'.')
    retry = true
  } finally {
    submit.disabled = add.disabled = task.readOnly = contact.readOnly = false
    submit.textContent = retry ? 'Повторить отправку' : 'Отправить заявку'
  }
}
}

