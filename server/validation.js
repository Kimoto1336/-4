'use strict';

const courses = require('../data/courses.json');
const allowedCourses = new Set(courses.map((course) => course.id));
const phonePattern = /^\+7\(\d{3}\)-\d{3}-\d{2}-\d{2}$/u;
const namePattern = /^[А-ЯЁа-яё]+(?:\s+[А-ЯЁа-яё]+)*$/u;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/u;

/**
 * Проверяет данные заявки на сервере.
 * Клиентская проверка нужна для удобства, но не заменяет эту проверку.
 *
 * @param {unknown} input Данные, полученные из тела HTTP-запроса.
 * @returns {{ values: object | null, errors: Record<string, string> }}
 */
function validateApplication(input) {
  const errors = {};

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      values: null,
      errors: { form: 'Переданы некорректные данные.' }
    };
  }

  const values = {
    fullName: typeof input.fullName === 'string' ? input.fullName.trim().replace(/\s+/gu, ' ') : '',
    phone: typeof input.phone === 'string' ? input.phone.trim() : '',
    email: typeof input.email === 'string' ? input.email.trim().toLowerCase() : '',
    course: typeof input.course === 'string' ? input.course.trim() : '',
    consent: input.consent === true
  };

  if (!values.fullName) {
    errors.fullName = 'Укажите ФИО.';
  } else if (values.fullName.length < 2 || values.fullName.length > 100 || !namePattern.test(values.fullName)) {
    errors.fullName = 'Используйте кириллицу и пробелы. Длина — от 2 до 100 символов.';
  }

  if (!values.phone) {
    errors.phone = 'Укажите номер телефона.';
  } else if (!phonePattern.test(values.phone)) {
    errors.phone = 'Введите телефон в формате +7(XXX)-XXX-XX-XX.';
  }

  if (!values.email) {
    errors.email = 'Укажите адрес электронной почты.';
  } else if (values.email.length > 254 || !emailPattern.test(values.email)) {
    errors.email = 'Проверьте формат адреса электронной почты.';
  }

  if (!values.course) {
    errors.course = 'Выберите курс.';
  } else if (!allowedCourses.has(values.course)) {
    errors.course = 'Выбран неизвестный курс.';
  }

  if (!values.consent) {
    errors.consent = 'Необходимо согласие на обработку персональных данных.';
  }

  return {
    values: Object.keys(errors).length === 0 ? values : null,
    errors
  };
}

module.exports = { validateApplication, allowedCourses };
