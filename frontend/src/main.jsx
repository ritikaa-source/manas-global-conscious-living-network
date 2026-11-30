import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowRight, Check, ChevronRight, Clock3, Compass, Globe2, Heart, Leaf, LockKeyhole, Mic, MicOff, MoonStar, Pause, Play, RefreshCw, Share2, Sparkles, Sun, Trash2, Volume2, VolumeX, Waves } from 'lucide-react';
import './style.css';

const API = import.meta.env.VITE_API_URL || '';
async function api(path, options={}) {
  let response;
  try {
    response = await fetch(`${API}/api${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  } catch (error) {
    throw new Error(`Cannot connect to the MANAS backend at ${API || 'the current site'}. Make sure the backend is running on port 8000. Start the project with: docker compose up --build`);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `MANAS backend returned HTTP ${response.status}.`);
  return data;
}

const hourlyThoughts = [
  'May my thoughts bring peace, my words bring comfort, and my actions bring kindness.',
  'I choose patience in this moment and respect in every interaction.',
  'May every person I meet feel seen, heard and valued.',
  'Let me be a quiet source of courage, clarity and hope today.',
  'I release judgement and make space for understanding.',
  'May goodwill guide my choices and kindness shape my actions.'
];

function App() {
  const [tab, setTab] = useState('home');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const welcomeMessage = 'Welcome. I am glad you are here. Take a moment for yourself. There is no rush, nothing you need to prove. You can share whatever is on your mind. Let us pause, reflect and discover a more meaningful perspective together.';
  const shubhWelcomeMessage = 'Shubh Bhawna means having pure feelings and good wishes for everyone. It is the ability to maintain goodwill even when situations or people are not as we would like them to be.';
  const [shubhReply, setShubhReply] = useState(shubhWelcomeMessage);
  const [voiceReply, setVoiceReply] = useState(welcomeMessage);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [lastHeard, setLastHeard] = useState('');
  const [mode, setMode] = useState('demo');
  const [voiceDraft, setVoiceDraft] = useState('');
  const [thought, setThought] = useState('');
  const [sankalp, setSankalp] = useState('');
  const [sankalpLoading, setSankalpLoading] = useState(false);
  const [seva, setSeva] = useState('');
  const [category, setCategory] = useState('Everyday kindness');
  const [actions, setActions] = useState([]);
  const [reflections, setReflections] = useState([]);
  const [consent, setConsent] = useState(false);
  const [toast, setToast] = useState('');
  const [pauseRunning, setPauseRunning] = useState(false);
  const [pauseSeconds, setPauseSeconds] = useState(60);
  const [sharedMoment, setSharedMoment] = useState(false);
  const recognitionRef = useRef(null);
  const latestVoiceRef = useRef('');
  const conversationRef = useRef([]);
  const welcomeEntryRef = useRef(0);
  const voicesRef = useRef([]);
  const audioRef = useRef(null);

  const [hourThought, setHourThought] = useState(() => hourlyThoughts[new Date().getHours() % hourlyThoughts.length]);
  const [nextHour, setNextHour] = useState(() => { const d = new Date(); d.setHours(d.getHours()+1,0,0,0); return d; });

  useEffect(() => { if (tab === 'seva') loadActions(); if (tab === 'reflections') loadReflections(); }, [tab]);
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const loadVoices = () => { voicesRef.current = window.speechSynthesis.getVoices(); };
    loadVoices(); window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
  }, []);
  useEffect(() => {
    if (tab !== 'speak') return;
    const entry = ++welcomeEntryRef.current;
    conversationRef.current = []; latestVoiceRef.current = ''; setLastHeard(''); setVoiceReply(welcomeMessage);
    const timer = window.setTimeout(() => { if (welcomeEntryRef.current === entry && !voiceMuted) speak(welcomeMessage); }, 450);
    return () => window.clearTimeout(timer);
  }, [tab]);
  useEffect(() => { const refresh = () => { const now = new Date(); setHourThought(hourlyThoughts[now.getHours() % hourlyThoughts.length]); const next = new Date(now); next.setHours(now.getHours()+1,0,0,0); setNextHour(next); }; const timer = window.setInterval(refresh, 30000); return () => window.clearInterval(timer); }, []);
  useEffect(() => { if (!pauseRunning) return; const timer = window.setInterval(() => setPauseSeconds(s => { if (s <= 1) { window.clearInterval(timer); setPauseRunning(false); notify('Your mindful pause is complete. Carry this calm into your next moment.'); return 0; } return s-1; }), 1000); return () => window.clearInterval(timer); }, [pauseRunning]);
  useEffect(() => () => { window.speechSynthesis?.cancel(); audioRef.current?.pause?.(); recognitionRef.current?.stop?.(); }, []);

  const notify = (text) => { setToast(text); window.setTimeout(() => setToast(''), 2800); };
  function chooseCompanionVoice() {
    const voices = voicesRef.current.length ? voicesRef.current : window.speechSynthesis.getVoices();
    const english = voices.filter(v => /^en(-|$)/i.test(v.lang));
    const indian = english.filter(v => /en-IN/i.test(v.lang));
    // Browser voice metadata is inconsistent; prefer voices commonly labelled female, then a natural Indian-English voice.
    const femaleHints = /female|woman|zira|samantha|aria|jenny|sara|heera|priya|kavya|veena|google.*uk.*english.*female/i;
    return indian.find(v => femaleHints.test(v.name)) || english.find(v => femaleHints.test(v.name)) || indian[0] || english[0] || voices[0] || null;
  }
  async function speak(text) {
    if (voiceMuted || !text?.trim()) return;
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeaking(true);
    try {
      const response = await fetch(`${API}/api/tts`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text })
      });
      if (response.status === 204 || !response.ok) { throw new Error('Neural TTS unavailable; using browser voice');}
      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl); audioRef.current = audio;
      audio.onended = () => { URL.revokeObjectURL(audioUrl); audioRef.current = null; setSpeaking(false); };
      audio.onerror = () => { URL.revokeObjectURL(audioUrl); audioRef.current = null; setSpeaking(false); };
      await audio.play();
    } catch (error) {
      // Browser speech is an explicit fallback if the neural voice key/provider is unavailable.
      if (!('speechSynthesis' in window)) { setSpeaking(false); notify('Voice playback is unavailable. Check the neural voice configuration.'); return; }
      const utterance = new SpeechSynthesisUtterance(text); const voice = chooseCompanionVoice();
      if (voice) { utterance.voice = voice; utterance.lang = voice.lang || 'en-IN'; } else utterance.lang = 'en-IN';
      utterance.rate = 0.91; utterance.pitch = 1.04; utterance.volume = 1;
      utterance.onend = () => setSpeaking(false); utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    }
  }
  async function processVoice(text, context='general') {
    const updateReply = context === 'goodwill' ? setShubhReply : setVoiceReply;
    const clean = text.trim(); if (!clean || thinking) return;
    latestVoiceRef.current = clean; setLastHeard(clean); setThinking(true); setVoiceError(''); updateReply('Let me reflect on what you shared…');
    try {
      const message = context === 'goodwill' ? `Help me cultivate goodwill and a kind response based on this: ${clean}` : clean;
      const data = await api('/chat', { method: 'POST', body: JSON.stringify({ message, language: 'en', save_reflection: false, history: conversationRef.current.slice(-8) }) });
      const reply = data.reply || 'I am listening. Could you tell me a little more about what matters most to you in this?';
      conversationRef.current = [...conversationRef.current, { role: 'user', content: clean }, { role: 'assistant', content: reply }].slice(-12);
      setMode(data.mode); updateReply(reply); speak(reply);
    } catch (error) {
      const fallback = `I heard you say: “${clean}”. Your thought matters. I’m having trouble reaching the reflection service right now. Please check the service and try again.`;
      updateReply(fallback);
      setVoiceError(error?.message || 'The reflection request failed. Please check the MANAS backend and try again.');
    } finally { setThinking(false); }
  }
  async function submitTypedMessage(event) {
    event.preventDefault();
    const message = voiceDraft.trim();
    if (!message || thinking) return;
    setVoiceDraft('');
    await processVoice(message);
  }
  function startVoice(context='general', onTranscript=null) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setVoiceError('Voice input is not available in this browser. Please open MANAS in Google Chrome.'); return; }
    setVoiceError(''); const recognition = new SpeechRecognition(); recognition.lang = 'en-IN'; recognition.interimResults = false; recognition.maxAlternatives = 1;
    recognition.onresult = (event) => { const text = event.results?.[0]?.[0]?.transcript || ''; setListening(false); if (text && onTranscript) onTranscript(text); else if (text) processVoice(text, context); };
    recognition.onerror = (event) => { setVoiceError(`Microphone message: ${event.error}. Please check microphone permission and try again.`); setListening(false); };
    recognition.onend = () => setListening(false); recognitionRef.current = recognition; setListening(true);
    try { recognition.start(); } catch { setListening(false); setVoiceError('The microphone could not start. Please try again.'); }
  }
  function stopVoice() { recognitionRef.current?.stop?.(); setListening(false); }
  function toggleVoiceMute() {
    setVoiceMuted(current => {
      const next = !current;
      if (next && 'speechSynthesis' in window) { window.speechSynthesis.cancel(); audioRef.current?.pause?.(); audioRef.current = null; setSpeaking(false); }
      return next;
    });
  }
  async function makeSankalp() {
    if (!thought.trim() || sankalpLoading) return;
    setSankalpLoading(true);
    try { const data = await api('/sankalp', { method: 'POST', body: JSON.stringify({ thought }) }); setSankalp(data.sankalp); setSeva(''); speak(data.sankalp); }
    catch (e) { notify(e.message); }
    finally { setSankalpLoading(false); }
  }
  async function makeSeva() {
    if (!sankalp) return;
    try { const data = await api('/seva', { method: 'POST', body: JSON.stringify({ sankalp, category }) }); setSeva(data.action); await loadActions(); }
    catch (e) { notify(e.message); }
  }
  async function loadActions() { try { setActions(await api('/seva')); } catch {} }
  async function completeAction(id) { try { await api(`/seva/${id}/complete`, { method: 'POST' }); await loadActions(); notify('A small action, made real.'); } catch (e) { notify(e.message); } }
  async function loadReflections() { try { setReflections(await api('/reflections')); } catch {} }
  async function saveCurrentReflection() {
    if (!latestVoiceRef.current) return notify('Speak with MANAS first, or share a thought in Sankalp Shakti.');
    if (!consent) return notify('Please provide consent before saving.');
    try { await api('/reflections', { method: 'POST', body: JSON.stringify({ text: latestVoiceRef.current, consent }) }); setConsent(false); await loadReflections(); notify('Reflection saved on this device.'); }
    catch (e) { notify(e.message); }
  }
  async function deleteReflection(id) { try { await api(`/reflections/${id}`, { method: 'DELETE' }); await loadReflections(); notify('Reflection deleted.'); } catch (e) { notify(e.message); } }
  async function shareThought(text) {
    try { await navigator.clipboard.writeText(text); notify('Elevated thought copied. Share it with someone.'); }
    catch { notify('Copy is unavailable in this browser. You can select the thought and copy it.'); }
  }
  function beginPause() { setPauseSeconds(60); setPauseRunning(true); }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><img src="/manas-lotus-art.jpg" alt="MANAS lotus"/></div><div><div className="brand-name">MANAS</div><div className="brand-sub">GLOBAL CONSCIOUS LIVING</div></div></div>
      <div className="side-label">YOUR SPACE</div>
      <nav>
        <NavButton active={tab==='home'} onClick={()=>setTab('home')} icon={<Compass size={18}/>} label="Overview"/>
        <NavButton active={tab==='speak'} onClick={()=>setTab('speak')} icon={<Mic size={18}/>} label="Speak with MANAS"/>
        <div className="side-label nav-section-label">THE FIVE PILLARS</div>
        <NavButton active={tab==='sankalp'} onClick={()=>setTab('sankalp')} icon={<Sparkles size={18}/>} label="Sankalp Shakti"/>
        <NavButton active={tab==='samay'} onClick={()=>setTab('samay')} icon={<Clock3 size={18}/>} label="Samay Shakti"/>
        <NavButton active={tab==='shubh'} onClick={()=>setTab('shubh')} icon={<Heart size={18}/>} label="Shubh Bhavna"/>
        <NavButton active={tab==='clock'} onClick={()=>setTab('clock')} icon={<Globe2 size={18}/>} label="Global Sankalp Network"/>
        <NavButton active={tab==='seva'} onClick={()=>setTab('seva')} icon={<Leaf size={18}/>} label="Sankalp-to-Seva"/>
        <div className="side-label nav-section-label">MY JOURNEY</div>
        <NavButton active={tab==='reflections'} onClick={()=>setTab('reflections')} icon={<MoonStar size={18}/>} label="My Reflections"/>
      </nav>
      <div className="sidebar-bottom"><div className="privacy-mini"><LockKeyhole size={16}/><span>Your thoughts stay yours.<br/><b>Private by default.</b></span></div><div className="version">ROUND 2 PROTOTYPE · v0.2</div></div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div className="mobile-brand"><img src="/manas-lotus-art.jpg" alt=""/> MANAS</div><div className="breadcrumb">A space to pause, reflect and contribute</div><div className="top-right"><span className="status-dot"/> LOCAL EXPERIENCE</div></header>
      <div className="page-wrap">
        {tab==='home' && <Home setTab={setTab}/>}
        {tab==='speak' && <section><PageHeading eyebrow="A MOMENT FOR YOU" title="Speak with MANAS" subtitle="A calm presence to listen, reflect and respond. Speak naturally, or type if voice is not available."/><VoiceRoom listening={listening} speaking={speaking} thinking={thinking} error={voiceError} reply={voiceReply} lastHeard={lastHeard} mode={mode} muted={voiceMuted} onToggleMute={toggleVoiceMute} onMic={()=>listening?stopVoice():startVoice()} onListen={()=>speak(voiceReply)} onWelcome={()=>speak(welcomeMessage)}/><form className="typed-fallback" onSubmit={submitTypedMessage}><label className="field-label" htmlFor="voice-message">Prefer not to use a microphone? Type your thought</label><div className="typed-fallback-controls"><textarea id="voice-message" value={voiceDraft} onChange={e=>setVoiceDraft(e.target.value)} placeholder="Share what is on your mind…" rows={2} maxLength={2000}/><button className="button-primary" type="submit" disabled={!voiceDraft.trim()||thinking}>{thinking?'Reflecting…':'Send thought'} <ArrowRight size={16}/></button></div></form><div className="privacy-consent"><LockKeyhole size={17}/><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I consent to save my latest shared thought</label><button className="button-secondary compact" onClick={saveCurrentReflection}>Save reflection</button></div></section>}
        {tab==='sankalp' && <section><PageHeading eyebrow="PILLAR 01 · THE POWER OF INTENTION" title="Sankalp Shakti" subtitle="Sankalp Shakti is the power to consciously create elevated, pure and positive thoughts.MANAS will help you discover a more elevated, constructive thought."/><div className="sankalp-workspace"><div className="panel sankalp-input-panel"><div className="pillar-feature-icon peach"><Sparkles size={25}/></div><div className="step-number">BEGIN WITH HONESTY</div><h3>What thought is present in your mind?</h3><p className="muted">Speak or write a few words about what you are experiencing. There is no right or wrong place to start.</p><textarea value={thought} onChange={e=>setThought(e.target.value)} placeholder="Today, I have been thinking about…" rows={5}/><div className="sankalp-actions"><button className="button-primary" onClick={makeSankalp} disabled={!thought.trim()||sankalpLoading}>{sankalpLoading?'Reflecting…':'Elevate my thought'} <Sparkles size={16}/></button><button className={`voice-inline ${listening?'recording':''}`} onClick={()=>listening?stopVoice():startVoice('general', setThought)}><Mic size={17}/>{listening?'Listening…':'Speak instead'}</button></div><p className="micro-note">Your original thought is treated with respect. MANAS offers a possibility, never a judgement.</p></div><div className="panel elevated-panel"><div className="elevated-glow"><div className="lotus-small"><img src="/manas-lotus-art.jpg" alt="Lotus"/></div></div><div className="step-number">A MORE ELEVATED PERSPECTIVE</div><h3>Your elevated Sankalp</h3>{sankalp?<><blockquote>{sankalp}</blockquote><div className="result-actions"><button className="button-secondary" onClick={()=>speak(sankalp)}><Volume2 size={15}/> Hear this Sankalp</button><button className="text-link" onClick={()=>{setTab('seva')}}>Express it through Seva <ArrowRight size={14}/></button></div></>:<div className="empty-result"><p>Your elevated thought will appear here.</p><small>When you share a thought, MANAS will help reshape it into a clear, kind and empowering intention.</small></div>}</div></div></section>}
        {tab==='samay' && <section><PageHeading eyebrow="PILLAR 02 · THE POWER OF CONSCIOUS TIME" title="Samay Shakti" subtitle="Samay Shakti is the ability to recognise the value of every moment and use time consciously"/><div className="samay-hero"><div className="samay-copy"><div className="pillar-feature-icon blue"><Clock3 size={26}/></div><div className="step-number">A MINUTE FOR YOURSELF</div><h2>Give this moment<br/><em>your full presence.</em></h2><p>Pause for one minute. Let your attention settle. Choose the quality you want to carry into the next moment.</p><div className="pause-counter">{String(Math.floor(pauseSeconds/60)).padStart(2,'0')}:{String(pauseSeconds%60).padStart(2,'0')}</div><button className="button-primary" onClick={()=>pauseRunning?setPauseRunning(false):beginPause()}>{pauseRunning?<><Pause size={16}/> Pause timer</>:<><Play size={16}/> {pauseSeconds===0?'Begin another pause':'Begin 1-minute pause'}</>}</button><button className="text-link reset-pause" onClick={()=>{setPauseRunning(false);setPauseSeconds(60)}}><RefreshCw size={13}/> Reset</button></div><div className="samay-art"><div className={`breath-orb ${pauseRunning?'breathing':''}`}><img src="/manas-lotus-art.jpg" alt="Lotus representing a mindful pause"/></div><div className="breath-orbit orbit-one"/><div className="breath-orbit orbit-two"/><span>PAUSE · BECOME AWARE · CHOOSE</span></div></div><div className="quote-banner"><div className="quote-mark">“</div><div><p>Time becomes meaningful when we bring awareness to the moment we are living.</p><small>SAMAY SHAKTI</small></div></div></section>}
        {tab==='shubh' && <section><PageHeading eyebrow="PILLAR 03 · GOODWILL FOR ALL" title="Shubh Bhavna" subtitle="Let goodwill shape the way you see, speak to and respond to others."/><div className="shubh-layout"><div className="shubh-art"><div className="heart-aura"><Heart size={66}/></div><div className="shubh-orbit orbit-one"/><div className="shubh-orbit orbit-two"/><div className="shubh-art-caption">A THOUGHT OF GOODWILL<br/>CAN BEGIN WITH YOU</div></div><div className="panel shubh-panel"><div className="step-number">A MOMENT OF GOODWILL</div><h3>Who could use a little kindness today?</h3><p className="muted">Bring someone to mind. Speak about the situation, and MANAS will help you explore a compassionate perspective.</p><VoiceRoomCompact listening={listening} thinking={thinking} speaking={speaking} onMic={()=>listening?stopVoice():startVoice('goodwill')} error={voiceError}/><div className="shubh-response">{shubhReply}</div><button className="button-secondary" onClick={()=>speak(shubhReply)}><Volume2 size={15}/> Listen again</button></div></div><div className="principle-strip"><Heart size={18}/><span><b>Goodwill without conditions.</b> A kind thought does not require agreement; it begins with respect for another person's humanity.</span></div></section>}
        {tab==='clock' && <section><PageHeading eyebrow="PILLAR 04 · A SHARED MOMENT FOR HUMANITY" title="Global Sankalp Network" subtitle="Every hour, pause for a moment and send an elevated thought of peace, hope and goodwill into the world."/><div className="clock-hero"><div className="clock-copy"><div className="clock-kicker"><Globe2 size={16}/> ONE WORLD · EVERY HOUR</div><h2>Let elevated thoughts<br/><em>travel through kindness.</em></h2><p>At the top of every hour, MANAS offers a shared thought for humanity. Reflect on it, hold it with sincerity, and carry it into your words and actions.</p><div className="clock-time"><Clock3 size={18}/><div><small>NEXT HOURLY PAUSE</small><b>{nextHour.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</b></div><span>Take one mindful minute</span></div></div><div className="globe-art"><div className="globe-ring ring-one"/><div className="globe-ring ring-two"/><div className="globe-core"><Globe2 size={108} strokeWidth={0.8}/></div><span className="globe-point p1"/><span className="globe-point p2"/><span className="globe-point p3"/><span className="globe-point p4"/><div className="globe-caption">ONE HUMANITY<br/>MANY GOOD WISHES</div></div></div><div className="hourly-thought-card"><div className="hourly-thought-top"><div><div className="step-number">THIS HOUR'S ELEVATED THOUGHT</div><h3>A thought to send into the world</h3></div><div className="hourly-icon"><Sun size={24}/></div></div><blockquote>“{hourThought}”</blockquote><div className="hourly-actions"><button className="button-primary" onClick={()=>speak(hourThought)}><Volume2 size={16}/> Listen to this thought</button><button className="button-secondary" onClick={()=>shareThought(hourThought)}><Share2 size={16}/> Share this thought</button><button className={`button-secondary ${sharedMoment?'selected':''}`} onClick={()=>{setSharedMoment(true);notify('You have joined this personal moment of goodwill. Carry it into one kind action.')}}>{sharedMoment?<Check size={16}/>:<Heart size={16}/>} {sharedMoment?'Moment embraced':'I embrace this thought'}</button></div><p className="micro-note">This is a shared invitation, not a live count or measurement of people's thoughts. You can share the message with others to help goodwill travel through everyday actions.</p></div></section>}
        {tab==='seva' && <section><PageHeading eyebrow="PILLAR 05 · TURN INTENTION INTO IMPACT" title="Sankalp-to-Seva" subtitle="Let a good intention find expression through one practical act."/><div className="seva-create panel"><div className="seva-intro"><div className="seva-symbol"><Heart size={24}/></div><div><div className="step-number">YOUR NEXT SMALL STEP</div><h3>What would you like to put into action?</h3><p className="muted">Choose a focus and we'll suggest one simple, voluntary action.</p></div></div><label className="field-label">My Sankalp</label><textarea value={sankalp} onChange={e=>setSankalp(e.target.value)} placeholder="I choose to bring kindness into my day…" rows={3}/><label className="field-label">Area of contribution</label><select value={category} onChange={e=>setCategory(e.target.value)}><option>Everyday kindness</option><option>Community support</option><option>Environment</option><option>Learning and sharing</option></select><button className="button-primary" onClick={makeSeva} disabled={!sankalp.trim()}>Suggest a Seva action <ArrowRight size={16}/></button>{seva&&<div className="suggested-action"><div className="suggested-check"><Check size={18}/></div><div><small>YOUR SUGGESTED ACTION</small><p>{seva}</p></div><button className="icon-button" onClick={()=>speak(seva)} title="Listen"><Volume2 size={17}/></button></div>}</div><div className="section-heading"><div><div className="step-number">CONTINUE THE JOURNEY</div><h3>My Seva actions</h3></div><span className="count-chip">{actions.length} actions</span></div><div className="action-list">{actions.length===0?<div className="empty-list"><Heart size={22}/><p>Your actions will appear here.</p><small>Every meaningful contribution can begin with something small.</small></div>:actions.map(item=><div className={`action-item ${item.completed?'completed':''}`} key={item.id}><div className="action-check">{item.completed?<Check size={17}/>:<Leaf size={17}/>}</div><div className="action-text"><small>{item.category.toUpperCase()}</small><p>{item.action}</p></div>{item.completed?<span className="done-label">Completed</span>:<button className="button-secondary compact" onClick={()=>completeAction(item.id)}>Mark done</button>}</div>)}</div></section>}
        {tab==='reflections' && <section><PageHeading eyebrow="YOUR PERSONAL JOURNEY" title="My Reflections" subtitle="A quiet space to revisit what you have consciously chosen to save."/><div className="privacy-banner"><LockKeyhole size={20}/><div><b>Your reflections are private by default.</b><p>Only reflections you explicitly consent to save appear here. You can delete them at any time.</p></div></div><div className="reflection-list">{reflections.length===0?<div className="empty-list large"><MoonStar size={25}/><h3>No saved reflections yet</h3><p>When you choose to save a reflection, it will be available here.</p><button className="button-secondary" onClick={()=>setTab('speak')}>Speak with MANAS <ArrowRight size={15}/></button></div>:reflections.map(item=><div className="reflection-item" key={item.id}><div className="reflection-date">{new Date(item.created_at).toLocaleString()}</div><p>{item.text}</p><button className="delete-button" onClick={()=>deleteReflection(item.id)}><Trash2 size={14}/> Delete</button></div>)}</div></section>}
      </div>
      <footer className="footer"><span>MANAS · Your thoughts matter. Your intentions can inspire change.</span><span>Pause. Express. Transform. Contribute.</span></footer>
    </main>
    <div className="sr-only" aria-live="polite" aria-atomic="true">{listening?'Listening to you.':thinking?'MANAS is reflecting on your words.':speaking?'MANAS is speaking.':''}{voiceError?` ${voiceError}`:''}</div>
    {toast&&<div className="toast" role="status"><Check size={16}/>{toast}</div>}
  </div>;
}

function NavButton({active,onClick,icon,label}) { return <button className={`nav-button ${active?'active':''}`} onClick={onClick} aria-label={label} aria-current={active?'page':undefined} title={label}>{icon}<span>{label}</span>{active&&<ChevronRight size={15} className="nav-chevron"/>}</button>; }
function PageHeading({eyebrow,title,subtitle}) { return <div className="page-heading"><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>; }
function VoiceRoom({listening,speaking,thinking,error,reply,lastHeard,mode,muted,onToggleMute,onMic,onListen,onWelcome}) { return <div className="voice-room"><div className="voice-sky"><div className={`voice-aura ${listening||speaking?'active':''}`}><div className="voice-orbit orbit-one"/><div className="voice-orbit orbit-two"/><div className="voice-lotus"><img src="/manas-lotus-art.jpg" alt="MANAS lotus presence"/></div><div className="voice-wave wave-one"/><div className="voice-wave wave-two"/></div></div><div className="voice-presence"><div className="presence-status"><span className={`presence-dot ${listening?'recording':speaking?'speaking':''}`}/>{listening?'LISTENING TO YOU':thinking?'REFLECTING ON YOUR WORDS':speaking?'SPEAKING WITH YOU':'HERE WITH YOU'}</div><h2>{listening?'I am listening…':thinking?'A moment of reflection…':speaking?'Sharing a thought with you':'A space to be heard.'}</h2><p>{listening?'Speak naturally. There is no need to rush.':thinking?'I am shaping a thoughtful response to what you shared.':'Whenever you are ready, touch the microphone and tell me what is on your mind.'}</p><button className={`main-mic ${listening?'recording':''}`} onClick={onMic} disabled={thinking}>{listening?<MicOff size={27}/>:<Mic size={27}/>}<span>{listening?'Tap to finish':'Speak to MANAS'}</span></button><div className="voice-hint"><LockKeyhole size={13}/> Voice interaction · No chat window · Private by default</div><div className="voice-audio-controls"><button className="listen-again" onClick={onWelcome}><Play size={14}/> Hear welcome</button><button className="listen-again" onClick={onToggleMute}>{muted?<VolumeX size={14}/>:<Volume2 size={14}/>} {muted?'Unmute voice':'Mute voice'}</button></div></div><div className="voice-response"><div className="response-label"><Waves size={15}/> MANAS {mode!=='demo'?'· AI REFLECTION':'· REFLECTION MODE'}</div><p>{reply}</p><button className="listen-again" onClick={onListen}><Volume2 size={15}/> Listen again</button>{lastHeard&&<div className="heard-line"><span>YOU SHARED</span> “{lastHeard}”</div>}</div>{error&&<div className="inline-error voice-error">{error}</div>}</div>; }
function VoiceRoomCompact({listening,thinking,speaking,onMic,error}) { return <div className="compact-voice"><div className="compact-voice-status">{listening?'LISTENING…':thinking?'REFLECTING…':speaking?'SPEAKING…':'SPEAK YOUR THOUGHT'}</div><button className={`compact-mic ${listening?'recording':''}`} onClick={onMic} disabled={thinking}><Mic size={22}/></button><small>{listening?'Tap to finish speaking':'Tap the microphone to begin'}</small>{error&&<div className="inline-error">{error}</div>}</div>; }
function Home({setTab}) { return <section>
  <div className="welcome-banner"><div className="welcome-copy"><div className="eyebrow">MANAS — ROUND 2 PROTOTYPE</div><h1>A global network for<br/><em>conscious living.</em></h1><p>Your thoughts matter. Your intentions can inspire change.</p><div className="home-tagline">A space to pause, reflect and contribute.</div><button className="button-primary" onClick={()=>setTab('sankalp')}>Start with a thought <ArrowRight size={16}/></button></div><div className="welcome-art"><div className="halo halo-a"/><div className="halo halo-b"/><div className="halo halo-c"/><div className="welcome-orb"><img src="/manas-lotus-art.jpg" alt="A luminous lotus flower"/></div><span className="spark s-a">✦</span><span className="spark s-b">✧</span><span className="spark s-c">✦</span></div></div>
  <ol className="journey-steps" aria-label="The MANAS journey"><li><span>01</span> Share a thought</li><li><span>02</span> Shape an intention</li><li><span>03</span> Choose one small action</li></ol>
  <div className="pillars-heading"><div><div className="eyebrow">OUR FIVE PILLARS</div><h2>Five pillars. One conscious world.</h2><p>Five connected expressions of conscious living—from inner awareness to meaningful contribution.</p></div><span className="pillars-caption">THE FOUNDATION OF MANAS</span></div>
  <div className="pillars-grid">
    <PillarCard number="01" icon={<Sparkles/>} title="Sankalp Shakti" subtitle="THOUGHT INTO INTENTION" text="Become aware of your thoughts and elevate them into clear, constructive intentions." onClick={()=>setTab('sankalp')}/>
    <PillarCard number="02" icon={<Clock3/>} title="Samay Shakti" subtitle="CONSCIOUS USE OF TIME" text="Create meaningful pauses and bring awareness to the moment you are living." onClick={()=>setTab('samay')}/>
    <PillarCard number="03" icon={<Heart/>} title="Shubh Bhavna" subtitle="GOODWILL FOR ALL" text="Nurture compassion, respect and kind feelings in your everyday interactions." onClick={()=>setTab('shubh')}/>
    <PillarCard number="04" icon={<Globe2/>} title="Global Sankalp Network" subtitle="SHARED GOODWILL" text="Join an hourly invitation to hold elevated thoughts for humanity and share them through action." onClick={()=>setTab('clock')}/>
    <PillarCard number="05" icon={<Leaf/>} title="Sankalp-to-Seva" subtitle="INTENTION INTO ACTION" text="Translate a good intention into a practical act of kindness or service." onClick={()=>setTab('seva')}/>
  </div>
  <div className="quote-banner"><div className="quote-mark">“</div><div><p>A better world can begin with a more conscious next thought—and the action that follows.</p><small>THE MANAS INVITATION</small></div><div className="quote-leaf"><Leaf size={35}/></div></div><div className="home-bottom"><div><LockKeyhole size={17}/><span><b>Designed with care.</b> Your reflections are private unless you choose to save them.</span></div><button className="text-link" onClick={()=>setTab('reflections')}>Privacy & reflections <ArrowRight size={14}/></button></div></section>; }
function PillarCard({number,icon,title,subtitle,text,onClick}) { return <button className="pillar-card" onClick={onClick}><div className="pillar-card-top"><span>{number}</span><div className="pillar-icon">{icon}</div></div><div className="pillar-subtitle">{subtitle}</div><h3>{title}</h3><p>{text}</p><div className="pillar-link">Explore pillar <ArrowRight size={14}/></div></button>; }

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
