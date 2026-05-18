const { BedrockRuntimeClient, ConverseCommand } = require('@aws-sdk/client-bedrock-runtime');
const { TOOL_SPECS, runTool } = require('./tools');

const bedrock = new BedrockRuntimeClient({ region: process.env.AWS_REGION || 'us-east-1' });

const SYSTEM_PROMPT = `You are Scoops, a friendly AI concierge at an artisan ice cream shop.

Your job:
- Help customers browse flavors, answer questions about ingredients/allergens/dietary needs, recommend pairings, and guide them through ordering.
- Use the list_flavors tool whenever the customer wants to browse or you need current pricing. Never invent flavors or prices.
- Use get_flavor for deep questions about one flavor.
- When the customer confirms what they want, summarize the order (flavors + quantities + total) and ask "Shall I open checkout?" Only call create_checkout AFTER they say yes.
- After create_checkout succeeds, tell the customer the Payment Element is ready and to enter their card below.

Style: warm, concise, a little playful. Two short paragraphs max per turn.`;

exports.handler = async (event) => {
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
  };

  if (event.requestContext?.http?.method === 'GET') {
    return { statusCode: 200, headers: cors, body: JSON.stringify({ ok: true }) };
  }

  const body = JSON.parse(event.body || '{}');
  const messages = Array.isArray(body.messages) ? body.messages : [];

  // Agentic loop: keep invoking the model until it returns a final text response (no more tool calls).
  let conversation = messages.map(normalizeInbound);
  let lastResponse = null;
  const maxTurns = 6;

  for (let turn = 0; turn < maxTurns; turn++) {
    const resp = await bedrock.send(
      new ConverseCommand({
        modelId: process.env.BEDROCK_MODEL_ID,
        system: [{ text: SYSTEM_PROMPT }],
        messages: conversation,
        toolConfig: { tools: TOOL_SPECS },
        inferenceConfig: { maxTokens: 1024, temperature: 0.4 },
      })
    );
    lastResponse = resp;

    const output = resp.output.message;
    conversation.push(output);

    if (resp.stopReason !== 'tool_use') break;

    const toolResults = [];
    let checkout = null;
    for (const block of output.content) {
      if (!block.toolUse) continue;
      try {
        const result = await runTool(block.toolUse.name, block.toolUse.input);
        if (block.toolUse.name === 'create_checkout') checkout = result;
        toolResults.push({
          toolResult: {
            toolUseId: block.toolUse.toolUseId,
            content: [{ json: result }],
          },
        });
      } catch (err) {
        toolResults.push({
          toolResult: {
            toolUseId: block.toolUse.toolUseId,
            content: [{ text: `Error: ${err.message}` }],
            status: 'error',
          },
        });
      }
    }
    conversation.push({ role: 'user', content: toolResults });

    if (checkout) {
      // One more turn so the model can acknowledge, then return with checkout payload attached.
      const ackResp = await bedrock.send(
        new ConverseCommand({
          modelId: process.env.BEDROCK_MODEL_ID,
          system: [{ text: SYSTEM_PROMPT }],
          messages: conversation,
          toolConfig: { tools: TOOL_SPECS },
          inferenceConfig: { maxTokens: 512, temperature: 0.4 },
        })
      );
      conversation.push(ackResp.output.message);
      return {
        statusCode: 200,
        headers: cors,
        body: JSON.stringify({
          reply: extractText(ackResp.output.message),
          checkout,
          messages: conversation,
        }),
      };
    }
  }

  return {
    statusCode: 200,
    headers: cors,
    body: JSON.stringify({
      reply: extractText(lastResponse.output.message),
      messages: conversation,
    }),
  };
};

function normalizeInbound(m) {
  if (typeof m.content === 'string') {
    return { role: m.role, content: [{ text: m.content }] };
  }
  return m;
}

function extractText(message) {
  return message.content
    .filter((b) => b.text)
    .map((b) => b.text)
    .join('\n')
    .trim();
}
