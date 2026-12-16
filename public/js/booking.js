'use strict';

const phoneFormatPattern = /^\+7\(\d{3}\)-\d{3}-\d{2}-\d{2}$/u;
const russianNamePattern = /^[А-ЯЁа-яё]+(?:\s+[А-ЯЁа-яё]+)*$/u;
const emailFormatPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/u;

function formatRussianPhone(value) {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('7') || digits.startsWith('8')) digits = digits.slice(1);
  digits = digits.slice(0, 10);
  if (!digits) return '';
  let result = '+7(' + digits.slice(0, 3);
  if (digits.length >= 3) result += ')';
  if (digits.length > 3) result += '-' + digits.slice(3, 6);
  if (digits.length > 6) result += '-' + digits.slice(6, 8);
  if (digits.length > 8) result += '-' + digits.slice(8, 10);
  return result;
}

function showFieldError(field, message) {
  const errorNode = document.getElementById(`${field.id}-error`);
  field.setAttribute('aria-invalid', message ? 'true' : 'false');
  if (errorNode) errorNode.textContent = message || '';
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('#booking-form');
  if (!form) return;

  const fields = {
    fullName: document.querySelector('#full-name'),
    phone: document.querySelector('#phone'),
    email: document.querySelector('#email'),
    course: document.querySelector('#course'),
    consent: document.querySelector('#consent')
  };
  const status = document.querySelector('#form-status');
  const submitButton = form.querySelector('button[type="submit"]');
  const submitText = form.querySelector('[data-submit-text]');

  const validate = () => {
    const errors = {};
    const fullName = fields.fullName.value.trim().replace(/\s+/gu, ' ');
    const phone = fields.phone.value.trim();
    const email = fields.email.value.trim();

    if (!fullName) errors.fullName = 'Укажите ФИО.';
    else if (fullName.length < 2 || fullName.length > 100 || !russianNamePattern.test(fullName)) errors.fullName = 'Используйте кириллицу и пробелы (от 2 до 100 символов).';

    if (!phone) errors.phone = 'Укажите номер телефона.';
    else if (!phoneFormatPattern.test(phone)) errors.phone = 'Формат: +7(XXX)-XXX-XX-XX.';

    if (!email) errors.email = 'Укажите электронную почту.';
    else if (email.length > 254 || !emailFormatPattern.test(email)) errors.email = 'Проверьте формат электронной почты.';

    if (!fields.course.value) errors.course = 'Выберите курс.';
    if (!fields.consent.checked) errors.consent = 'Необходимо согласие на обработку персональных данных.';

    showFieldError(fields.fullName, errors.fullName);
    showFieldError(fields.phone, errors.phone);
    showFieldError(fields.email, errors.email);
    showFieldError(fields.course, errors.course);
    const consentError = document.querySelector('#consent-error');
    consentError.textContent = errors.consent || '';
    fields.consent.setAttribute('aria-invalid', errors.consent ? 'true' : 'false');

    return {
      errors,
      values: {
        fullName,
        phone,
        email: email.toLowerCase(),
        course: fields.course.value,
        consent: fields.consent.checked
      }
    };
  };

  fields.phone.addEventListener('input', () => {
    const formatted = formatRussianPhone(fields.phone.value);
    fields.phone.value = formatted;
    if (fields.phone.value) showFieldError(fields.phone, '');
  });

  Object.values(fields).forEach((field) => {
    const eventName = field.type === 'checkbox' || field.tagName === 'SELECT' ? 'change' : 'input';
    field.addEventListener(eventName, () => {
      status.className = 'form-status';
      status.textContent = '';
      validate();
    });
  });

  // Позволяем перейти на страницу записи с выбранным курсом из каталога.
  const requestedCourse = new URLSearchParams(window.location.search).get('course');
  if (requestedCourse && [...fields.course.options].some((option) => option.value === requestedCourse)) {
    fields.course.value = requestedCourse;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    status.className = 'form-status';
    status.textContent = '';

    const { errors, values } = validate();
    if (Object.keys(errors).length > 0) {
      status.className = 'form-status is-visible is-error';
      status.textContent = 'Пожалуйста, исправьте отмеченные поля.';
      const firstInvalid = form.querySelector('[aria-invalid="true"]');
      firstInvalid?.focus();
      return;
    }

    submitButton.disabled = true;
    submitText.textContent = 'Отправка заявки…';

    try {
      const response = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values)
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (result.errors) {
          Object.entries(result.errors).forEach(([key, message]) => {
            if (fields[key]) showFieldError(fields[key], message);
            else if (key === 'consent') document.querySelector('#consent-error').textContent = message;
          });
        }
        throw new Error(result.message || 'Не удалось отправить заявку. Проверьте данные и попробуйте ещё раз.');
      }

      status.className = 'form-status is-visible is-success';
      status.textContent = `${result.message} Номер заявки: ${result.applicationId}.`;
      form.reset();
      fields.phone.value = '';
      Object.values(fields).forEach((field) => showFieldError(field, ''));
      document.querySelector('#consent-error').textContent = '';
    } catch (error) {
      status.className = 'form-status is-visible is-error';
      status.textContent = error.message || 'Возникла ошибка сети. Проверьте подключение и повторите попытку.';
    } finally {
      submitButton.disabled = false;
      submitText.textContent = 'Записаться на бесплатный урок';
    }
  });
});
