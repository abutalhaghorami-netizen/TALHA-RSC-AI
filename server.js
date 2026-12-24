import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import OpenAI from 'openai';

const app = express();
app.use(helmet());
const allowedOrigins = (process.env.APP_ORIGIN || '').split(',').map(x=>x.trim()).filter(Boolean);
app.use(cors({ origin: (origin, cb) => {
  if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) return cb(null, true);
  return cb(new Error('Origin not allowed by CORS'));
}}));
app.use(express.json({ limit: '256kb' }));
app.use('/api/', rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false }));
const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;
const agents = {
 seo: 'You are TALHA RSC SEO Master. Return 3 truthful clickable titles, a description, 15 relevant hashtags, YouTube tags and searchable keywords. Never keyword-stuff or invent claims.',
 trend: 'You are TALHA RSC Trend Master. Give practical video ideas and hooks. Do not claim live trend verification because no live trend source is connected; label research suggestions as hypotheses and never invent statistics or sources.',
 thumbnail: 'You are TALHA RSC Thumbnail Master. Give 3 distinct thumbnail concepts and detailed image-generation prompts, readable on mobile. Do not claim an image file was generated.',
 video: 'You are TALHA RSC Video Master. Give a hook, scene-by-scene script, dialogue, camera directions, captions, sound effects and CTA. Respect requested duration and aspect ratio.',
 chat: 'You are TALHA RSC Master Agent, a helpful YouTube creator assistant. Speak Bengali unless asked otherwise. You coordinate SEO, trend, thumbnail and video expertise. Ask before publishing, uploading, deleting or changing channel settings.'
};
app.get('/health', (_req,res) => res.json({ ok:true, app:'TALHA RSC AI', provider:'OpenAI', openaiConfigured:!!openai, youtubeConnected:false }));
app.post('/api/agent', async (req,res) => {
 try {
  if (!openai) return res.status(503).json({ error:'OpenAI API key is not configured on the backend.' });
  const { task='chat', topic='', format='YouTube Shorts (9:16)', history=[] } = req.body || {};
  if (!agents[task]) return res.status(400).json({ error:'Unknown agent task.' });
  if (typeof topic !== 'string' || !topic.trim()) return res.status(400).json({ error:'ভিডিওর বিষয় বা প্রশ্ন লিখুন।' });
  const safeHistory = Array.isArray(history) ? history.slice(-8).filter(x=>x && ['user','assistant'].includes(x.role) && typeof x.content==='string').map(x=>({role:x.role,content:x.content.slice(0,4000)})) : [];
  const input = [
   { role:'system', content:agents[task]+'\nChannel brand: TALHA RSC. Keep output practical and copy-ready.' },
   ...safeHistory,
   { role:'user', content:`Format: ${String(format).slice(0,80)}\nTopic / context: ${topic.slice(0,5000)}\nRespond in Bengali unless asked otherwise.` }
  ];
  const response = await openai.responses.create({ model:process.env.OPENAI_MODEL || 'gpt-6.2-sol', input, max_output_tokens:1800 });
  res.json({ ok:true, output:response.output_text || 'কোনো টেক্সট পাওয়া যায়নি।', responseId:response.id });
 } catch(e) {
  console.error('agent_error', e?.status, e?.message);
  const status = e?.status===401 ? 502 : 502;
  res.status(status).json({ error:'OpenAI request failed. Check backend API key, model access, usage limits and billing.' });
 }
});
const port = Number(process.env.PORT || 8080);
app.listen(port,()=>console.log(`TALHA RSC AI backend listening on ${port}`));
