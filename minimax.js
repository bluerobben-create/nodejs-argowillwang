const express = require('express');
const axios = require('axios');

const app = express();
app.use(express.json());

const MINIMAX_API_KEY = process.env.MINIMAX_API_KEY || '';
const MINIMAX_GROUP_ID = process.env.MINIMAX_GROUP_ID || '';
const MINIMAX_MODEL = process.env.MINIMAX_MODEL || 'MiniMax-Text-01';
const MINIMAX_PORT = process.env.MINIMAX_PORT || 3001;
const MINIMAX_API_BASE = 'https://api.minimax.chat/v1';

const AVAILABLE_MODELS = [
  'MiniMax-Text-01',
  'MiniMax-Text-01-Lightning',
  'abab6.5s-chat',
  'abab5.5s-chat',
  'abab5.5-chat',
  'abab5-chat',
];

app.get('/', (req, res) => {
  res.json({
    service: 'MiniMax API Proxy',
    current_model: MINIMAX_MODEL,
    api_key_configured: !!MINIMAX_API_KEY,
    endpoints: {
      'GET /minimax/models': 'List available models',
      'POST /minimax/chat': 'Send chat completion request',
    },
  });
});

// 列出可用模型及当前选中模型
app.get('/minimax/models', (req, res) => {
  res.json({
    available_models: AVAILABLE_MODELS,
    current_model: MINIMAX_MODEL,
    api_key_configured: !!MINIMAX_API_KEY,
    hint: 'Set MINIMAX_MODEL env var to change the default model',
  });
});

// 聊天补全接口，支持通过请求体 model 字段切换模型
app.post('/minimax/chat', async (req, res) => {
  if (!MINIMAX_API_KEY) {
    return res.status(400).json({
      error: 'MINIMAX_API_KEY environment variable is not set',
    });
  }

  const model = req.body.model || MINIMAX_MODEL;
  const messages = req.body.messages;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages field is required and must be a non-empty array' });
  }

  if (!AVAILABLE_MODELS.includes(model)) {
    return res.status(400).json({
      error: `Invalid model "${model}". Available models: ${AVAILABLE_MODELS.join(', ')}`,
    });
  }

  const params = {};
  if (MINIMAX_GROUP_ID) params.GroupId = MINIMAX_GROUP_ID;

  const payload = {
    model,
    messages,
    stream: req.body.stream || false,
    temperature: req.body.temperature,
    top_p: req.body.top_p,
    max_tokens: req.body.max_tokens,
  };
  Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);

  try {
    const response = await axios.post(
      `${MINIMAX_API_BASE}/text/chatcompletion_v2`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${MINIMAX_API_KEY}`,
          'Content-Type': 'application/json',
        },
        params,
      }
    );
    res.json(response.data);
  } catch (err) {
    const status = err.response?.status || 500;
    res.status(status).json({
      error: err.message,
      details: err.response?.data,
    });
  }
});

app.listen(MINIMAX_PORT, () => {
  console.log(`MiniMax API proxy running on port ${MINIMAX_PORT}`);
  console.log(`Default model: ${MINIMAX_MODEL}`);
  console.log(`API key configured: ${!!MINIMAX_API_KEY}`);
  if (!MINIMAX_API_KEY) {
    console.warn('WARNING: MINIMAX_API_KEY is not set. Set it via environment variable.');
  }
});
