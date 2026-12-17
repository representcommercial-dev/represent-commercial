(() => {
  const quiz = document.querySelector('#quiz');
  const core = window.RCEnquiryCore;
  const measurement = window.RCPremisesAdsMeasurement;
  const transport = window.RCPremisesAdsDeliveryFactory.create({
    enabled: true,
    origin: window.location.origin,
    allowedOrigins: ['https://represent.au'],
    accessKey: document.currentScript.dataset.enquiryKey,
    core,
    fetch: window.fetch.bind(window)
  });
  const uncertainty = 'I’m not sure yet';
  const flexible = 'Flexible or unsure';
  const paths = {
    found: ['found', 'address', 'timing', 'budget', 'contact'],
    looking: ['found', 'type', 'area', 'timing', 'budget', 'contact']
  };
  const answers = { found: '', address: '', type: '', areas: [], areaNote: '', timing: '', budget: '', name: '', email: '', phone: '', business: '' };
  const questions = {
    found: { title: 'Have you found a property you’re considering?', hint: 'Nick will review your answers personally and contact you to arrange a first call.', options: [['found', 'Yes, I’ve found a property'], ['looking', 'I’m still looking']] },
    address: { title: 'Where is the property?', hint: 'Add the address or listing link if you have it handy.' },
    type: { title: 'What type of property do you need?', options: ['Warehouse or industrial', 'Office', 'Showroom or retail', 'Other or unsure'] },
    area: { title: 'Which areas would suit your business?', hint: 'Choose any that apply.', options: ['North Brisbane', 'South Brisbane', 'East Brisbane', 'West Brisbane', 'Inner Brisbane', flexible] },
    timing: { title: 'When are you looking to buy?', options: ['Within 3 months', '3 to under 6 months', '6 to 12 months', 'More than 12 months', uncertainty] },
    budget: { title: 'What is your indicative budget?', hint: 'An approximate range is fine.', options: ['Under $1 million', '$1 million to under $2 million', '$2 million to $5 million', 'Over $5 million', uncertainty] },
    contact: { title: 'Where should Nick contact you?', hint: 'Nick will be in touch to arrange a first call.' },
    sending: { title: 'Sending your enquiry', hint: 'Please wait while your enquiry is sent.' },
    success: { title: 'Thanks for sharing your purchase plans.', hint: 'Nick will review your answers and contact you to arrange a first call.' },
    error: { title: 'We couldn’t confirm your enquiry was sent.', hint: 'Your answers are still here. If you try again, Nick may receive a second copy. You can also call Nick directly.' }
  };
  const contactFields = [
    { key: 'name', label: 'First name', autocomplete: 'given-name', max: 80, required: true },
    { key: 'email', label: 'Email', type: 'email', autocomplete: 'email', max: 254, required: true },
    { key: 'phone', label: 'Phone (optional)', type: 'tel', autocomplete: 'tel', max: 30 },
    { key: 'business', label: 'Business name (optional)', autocomplete: 'organization', max: 150 }
  ];
  let current = 'found';
  let errors = {};
  let submission = null;

  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

  function field({ key, label, type = 'text', autocomplete, max, required }) {
    const error = errors[key];
    return `<div class="field">
      <label for="input-${key}">${label}</label>
      <input id="input-${key}" data-field="${key}" name="${key}" type="${type}" maxlength="${max}"
        ${autocomplete ? `autocomplete="${autocomplete}"` : ''} ${required ? 'required' : ''}
        value="${escape(answers[key])}" ${error ? `aria-invalid="true" aria-describedby="error-${key}"` : ''}>
      ${error ? `<p class="validation" id="error-${key}">${error}</p>` : ''}
    </div>`;
  }

  function choices(question, multi = false) {
    return `<div class="options${multi ? ' multi' : ''}" role="group" aria-labelledby="question">${question.options.map((option, index) => {
      const [value, label] = Array.isArray(option) ? option : [option, option];
      const pressed = multi ? answers.areas.includes(value) : answers[current] === value;
      return `<button class="option" type="button" data-option="${index}" aria-pressed="${pressed}">${label}</button>`;
    }).join('')}</div>`;
  }

  const continueButton = (label = 'Continue') => `<div class="submit-row"><button class="button green" type="submit">${label}</button></div>`;

  function controls(question) {
    switch (current) {
      case 'found':
      case 'type':
      case 'timing':
      case 'budget':
        return choices(question) + (answers[current] ? continueButton() : '');
      case 'address':
        return `<div class="fields">${field({ key: 'address', label: 'Address or listing link (optional)', max: 500 })}</div>${continueButton(answers.address.trim() ? 'Continue' : 'Skip for now')}`;
      case 'area':
        return choices(question, true) +
          '<p class="validation status" id="area-error" role="alert">' + (errors.areas || '') + '</p>' +
          `<div class="fields">${field({ key: 'areaNote', label: 'Suburbs or precincts (optional)', max: 200 })}</div>` + continueButton();
      case 'contact':
        return `<div class="fields contact-fields">${contactFields.map(field).join('')}</div>
          <div class="submit-row"><button class="button gold" type="submit">Send to Nick</button></div>
          <p class="quiz-note rc-ai-notice">We may use AI tools to help manage and respond to your enquiry. See our <a href="/privacy#website-enquiries" target="_blank" rel="noopener" aria-label="Privacy Policy (opens in a new tab)">Privacy Policy</a>.</p>`;
    }
  }

  function summary() {
    const values = submission || answers;
    const details = values.found === 'looking'
      ? [values.type, (values.areas || []).join(', '), values.areaNote]
      : [values.address || 'Specific property'];
    return `<ul class="confirmation">${[...details, 'Timing: ' + values.timing, 'Budget: ' + values.budget].filter(Boolean).map(item => `<li>${escape(item)}</li>`).join('')}</ul>`;
  }

  function render(focus = false) {
    const question = questions[current];
    const sequence = paths[answers.found];
    const index = sequence?.indexOf(current) ?? 0;
    const result = index === -1;
    const count = sequence?.length || 0;
    const progress = count ? ((result ? count : index + 1) / count) * 100 : 0;
    quiz.dataset.state = current;
    quiz.setAttribute('aria-busy', String(current === 'sending'));
    const title = '<h2 class="question" id="question" tabindex="-1">' + question.title + '</h2>';
    const hint = question.hint ? `<p class="hint">${question.hint}</p>` : '';
    let content = '';
    if (!result) {
      content = `<form novalidate aria-labelledby="question">${title}${hint}${controls(question)}</form>`;
    } else if (current === 'sending') {
      content = `${title}${hint}<div class="submit-row"><button class="button gold" type="button" disabled>Sending…</button></div>`;
    } else if (current === 'success') {
      content = `${title}${hint}${summary()}`;
    } else {
      content = `${title}${hint}<div class="submit-row"><button class="button green" type="button" data-action="retry">Try again</button><button class="button outline" type="button" data-action="edit">Check my details</button></div><a class="direct" href="tel:+61401825999">Call Nick on 0401 825 999</a>`;
    }
    quiz.innerHTML = `<div class="quiz-top">
      ${index > 0 ? '<button class="back" type="button" data-action="back">Back</button>' : '<span>Your purchase</span>'}
      ${result ? '' : `<span>Question ${index + 1}${count ? ' of ' + count : ''}</span>`}
      </div><div class="progress" aria-hidden="true"><span style="width:${progress}%"></span></div>${content}`;
    if (focus) focusQuestion();
  }

  function focusQuestion(jump = false) {
    const heading = document.querySelector('#question');
    heading.focus({ preventScroll: true });
    const bounds = quiz.getBoundingClientRect();
    if (jump || bounds.top < 0 || heading.getBoundingClientRect().bottom > innerHeight - 30) {
      quiz.scrollIntoView({ block: 'start' });
    }
  }

  function go(step) {
    current = step;
    errors = {};
    render(true);
  }

  function advance() {
    const sequence = paths[answers.found];
    go(sequence[sequence.indexOf(current) + 1]);
  }

  function updateAreas(choice, button) {
    if (answers.areas.includes(choice)) {
      answers.areas = answers.areas.filter(area => area !== choice);
    } else {
      answers.areas = choice === flexible ? [flexible] : [...answers.areas.filter(area => area !== flexible), choice];
    }
    for (const option of button.parentElement.children) {
      option.setAttribute('aria-pressed', String(answers.areas.includes(questions.area.options[Number(option.dataset.option)])));
    }
    document.querySelector('#area-error').textContent = '';
  }

  function validateContact() {
    const first = answers.name.trim();
    const email = answers.email.trim();
    const phone = answers.phone.trim();
    errors = {};
    if (!first) errors.name = 'Enter your first name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
    if (phone && (!/^\+?[\d ()-]+$/.test(phone) || !/^\d{8,15}$/.test(phone.replace(/\D/g, '')))) {
      errors.phone = 'Enter a valid phone number or leave this field blank.';
    }
    const firstError = Object.keys(errors)[0];
    if (!firstError) return true;
    render();
    document.querySelector('#input-' + firstError).focus();
    return false;
  }

  function snapshot() {
    const { found, timing, budget, name, email, phone, business, address, type, areas, areaNote } = answers;
    return {
      found, timing, budget, name: name.trim(), email: email.trim(), phone: phone.trim(), business: business.trim(),
      ...(found === 'found' ? { address: address.trim() } : { type, areas: [...areas], areaNote: areaNote.trim() })
    };
  }

  function submissionSnapshot(brief) {
    const id = 'bp-' + crypto.randomUUID();
    const found = brief.found === 'found';
    const description = brief.address || '';
    const isListing = /^https?:\/\//i.test(description);
    const location = found ? '' : [...brief.areas, brief.areaNote].filter(Boolean).join(', ');
    const requirement = [
      found ? 'Property already identified' : 'Still looking',
      found && description ? (isListing ? 'Listing link: ' : 'Property address: ') + description : '',
      brief.type ? 'Property type: ' + brief.type : '',
      location ? 'Preferred areas: ' + location : '',
      'Timing: ' + brief.timing,
      'Indicative budget: ' + brief.budget,
      brief.business ? 'Business name: ' + brief.business : ''
    ].filter(Boolean).join('\n').slice(0, core.REQUIREMENT_CAP);

    const payload = Object.freeze({
      first_name: brief.name,
      email: brief.email,
      phone: brief.phone,
      business_name: brief.business,
      property_identified: found ? 'Yes' : 'No',
      ...(found && description ? (isListing ? { listing_url: description } : { property_address: description }) : {}),
      ...(brief.type ? { property_type: brief.type } : {}),
      ...(location ? { preferred_location: location } : {}),
      timing: brief.timing,
      budget: brief.budget,
      requirement,
      website_submission_id: id,
      form_stream: 'buy-premises-ads',
      cta_clicked: 'hero-quiz',
      enquiry_service: "Buyer's Agency and Acquisition Advisory",
      service_line: 'Buyer-Side Acquisition / Advisory',
      enquiry_type: 'acquisition',
      intent_family: 'Buyer Acquisition',
      buyer_type: 'Owner-occupier'
    });

    const result = Object.freeze({ id, payload });
    try { return measurement ? measurement.snapshot(result) : result; } catch (_) { return result; }
  }

  let frozenAttempt;
  let sentForThisVisit = false;
  async function send() {
    if (!frozenAttempt || current === 'sending' || sentForThisVisit) return;
    go('sending');
    const result = await core.deliver(transport, frozenAttempt);
    if (result.category !== 'accepted') {
      go('error');
      return;
    }
    sentForThisVisit = true;
    go('success');
    try { measurement?.accepted(frozenAttempt); } catch (_) {}
  }

  quiz.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.dataset.option !== undefined) {
      const option = questions[current].options[Number(button.dataset.option)];
      if (current === 'area') {
        updateAreas(option, button);
        return;
      }
      answers[current] = Array.isArray(option) ? option[0] : option;
      advance();
    }
    if (button.dataset.action === 'back') {
      const sequence = paths[answers.found];
      go(sequence[sequence.indexOf(current) - 1]);
    }
    if (button.dataset.action === 'edit') {
      go('contact');
    }
    if (button.dataset.action === 'retry') send();
  });

  quiz.addEventListener('input', event => {
    const input = event.target;
    const key = input.dataset.field;
    if (!key) return;
    answers[key] = input.value;
    if (input.hasAttribute('aria-invalid')) {
      document.querySelector('#error-' + key)?.remove();
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
    if (key === 'address') quiz.querySelector('[type="submit"]').textContent = input.value.trim() ? 'Continue' : 'Skip for now';
  });

  quiz.addEventListener('submit', event => {
    event.preventDefault();
    if (current === 'area' && !answers.areas.length) {
      document.querySelector('#area-error').textContent = 'Choose an area, or select Flexible or unsure.';
      quiz.querySelector('.option').focus();
      return;
    }
    if (current === 'contact') {
      if (validateContact()) {
        const revised = snapshot();
        if (!frozenAttempt || JSON.stringify(revised) !== JSON.stringify(submission)) {
          frozenAttempt = submissionSnapshot(revised);
          submission = revised;
        }
        send();
      }
      return;
    }
    advance();
  });

  document.querySelectorAll('[data-jump]').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      if (link.dataset.branch && current !== 'sending' && !sentForThisVisit) {
        answers.found = link.dataset.branch;
        go(paths[answers.found][1]);
      }
      focusQuestion(true);
    });
  });

  render();
})();
