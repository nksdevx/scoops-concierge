const config = window.SCOOPS_CONFIG || {};
const API_URL = config.apiUrl || 'http://localhost:3001';
const STRIPE_PUBLISHABLE_KEY = config.stripePublishableKey || '';

const stripe = STRIPE_PUBLISHABLE_KEY ? Stripe(STRIPE_PUBLISHABLE_KEY) : null;

const messagesEl = document.getElementById('messages');
const composer = document.getElementById('composer');
const input = document.getElementById('input');
const checkoutPane = document.getElementById('checkout-pane');
const orderSummary = document.getElementById('order-summary');
const orderTotal = document.getElementById('order-total');
const payButton = document.getElementById('pay-button');
const paymentMessageEl = document.getElementById('payment-message');

let conversation = [];
let elements = null;
let activeCheckout = null;

function render(role, text) {
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  div.textContent = text;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderSystem(text) {
  render('system', text);
}

async function send(userText) {
  render('user', userText);
  conversation.push({ role: 'user', content: userText });

  const thinking = document.createElement('div');
  thinking.className = 'msg assistant';
  thinking.textContent = '…';
  messagesEl.appendChild(thinking);

  try {
    const resp = await fetch(`${API_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: conversation }),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    thinking.textContent = data.reply;
    conversation = data.messages || conversation;
    if (data.checkout) openCheckout(data.checkout);
  } catch (err) {
    thinking.textContent = `Sorry — something went wrong (${err.message}).`;
  }
}

function openCheckout(checkout) {
  activeCheckout = checkout;
  orderSummary.innerHTML = '';
  for (const item of checkout.line_items) {
    const li = document.createElement('li');
    li.innerHTML = `<span>${item.quantity}× ${item.name}</span><span>$${(item.subtotal / 100).toFixed(2)}</span>`;
    orderSummary.appendChild(li);
  }
  orderTotal.textContent = `Total: $${(checkout.amount / 100).toFixed(2)}`;
  checkoutPane.hidden = false;

  if (!stripe) {
    paymentMessageEl.textContent = 'Stripe publishable key not configured — set window.SCOOPS_CONFIG.stripePublishableKey in config.js.';
    return;
  }

  elements = stripe.elements({ clientSecret: checkout.client_secret, appearance: { theme: 'flat' } });
  const paymentElement = elements.create('payment');
  paymentElement.mount('#payment-element');
  paymentElement.on('ready', () => { payButton.disabled = false; });
}

payButton.addEventListener('click', async () => {
  if (!elements || !stripe) return;
  payButton.disabled = true;
  paymentMessageEl.textContent = '';

  const { error, paymentIntent } = await stripe.confirmPayment({
    elements,
    redirect: 'if_required',
  });

  if (error) {
    paymentMessageEl.textContent = error.message;
    payButton.disabled = false;
    return;
  }
  if (paymentIntent && paymentIntent.status === 'succeeded') {
    paymentMessageEl.style.color = '#2a8a4d';
    paymentMessageEl.textContent = `✓ Payment succeeded (${paymentIntent.id}). Enjoy!`;
    renderSystem(`Payment succeeded — order ${paymentIntent.id}.`);
  } else {
    paymentMessageEl.textContent = `Status: ${paymentIntent?.status || 'unknown'}`;
  }
});

composer.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  send(text);
});

renderSystem('Say hi to Scoops, or ask "what flavors do you have today?"');
