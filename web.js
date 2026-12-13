const gallery = document.querySelector('#gallery');
const size = document.querySelector('#size');
const sizeValue = document.querySelector('#size-value');

function updateShapeSize() {
  gallery.style.setProperty('--shape-scale', size.valueAsNumber / 100);
  sizeValue.value = `${size.value}%`;
}

size.addEventListener('input', updateShapeSize);
updateShapeSize();
document.querySelector('#size-control').hidden = false;

const form = document.querySelector('#formulario');
const status = document.querySelector('#form-status');
const send = form.querySelector('button');
const message = document.querySelector('#message');
const messageCount = document.querySelector('#message-count');
const maxWords = Number(form.dataset.maxWords);
const endpoint = form.dataset.endpoint.trim();

function updateWordCount() {
  const count = (message.value.match(/\S+/gu) ?? []).length;
  messageCount.textContent = `${count} / ${maxWords} words`;
  message.setCustomValidity(count > maxWords ? `Use ${maxWords} words or fewer.` : '');
}

message.addEventListener('input', updateWordCount);
updateWordCount();

if (endpoint) {
  send.disabled = false;
} else {
  status.textContent = 'Email delivery is awaiting setup.';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (send.disabled) return;

  updateWordCount();
  if (!form.reportValidity()) return;

  const response = new FormData(form);
  const name = response.get('name').trim();
  if (!name) {
    status.textContent = 'Enter your name to send your feedback.';
    form.elements.namedItem('name').focus();
    return;
  }
  response.set('name', name);
  response.set('message', message.value.trim());

  send.disabled = true;
  status.textContent = 'Sending your feedback…';
  try {
    const result = await fetch(endpoint, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: response,
    });
    if (!result.ok) throw new Error('Submission rejected');

    form.reset();
    updateWordCount();
    status.textContent = 'Thanks! Your feedback has been sent.';
  } catch {
    status.textContent = 'We could not confirm the submission. Your entries are still in the form.';
  } finally {
    send.disabled = false;
  }
});
