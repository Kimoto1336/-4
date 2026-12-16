'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateApplication } = require('../server/validation');

const validApplication = {
  fullName: 'Иванов Иван Иванович',
  phone: '+7(999)-123-45-67',
  email: 'ivan@example.com',
  course: 'english',
  consent: true
};

test('принимает корректную заявку', () => {
  const result = validateApplication(validApplication);
  assert.deepEqual(result.errors, {});
  assert.equal(result.values.fullName, validApplication.fullName);
});

test('отклоняет ФИО с латинскими буквами', () => {
  const result = validateApplication({ ...validApplication, fullName: 'Ivan Ivanov' });
  assert.equal(result.values, null);
  assert.ok(result.errors.fullName);
});

test('отклоняет телефон в неверном формате', () => {
  const result = validateApplication({ ...validApplication, phone: '+7 999 123-45-67' });
  assert.ok(result.errors.phone);
});

test('отклоняет неверный email и неизвестный курс', () => {
  const result = validateApplication({ ...validApplication, email: 'не-почта', course: 'german' });
  assert.ok(result.errors.email);
  assert.ok(result.errors.course);
});

test('требует согласие на обработку персональных данных', () => {
  const result = validateApplication({ ...validApplication, consent: false });
  assert.ok(result.errors.consent);
});

test('отклоняет пустые и некорректные данные', () => {
  const result = validateApplication({});
  assert.equal(result.values, null);
  assert.ok(result.errors.fullName);
  assert.ok(result.errors.phone);
  assert.ok(result.errors.email);
  assert.ok(result.errors.course);
  assert.ok(result.errors.consent);
});

test('нормализует пробелы в ФИО и приводит email к нижнему регистру', () => {
  const result = validateApplication({
    ...validApplication,
    fullName: '  Иванов   Иван   Иванович  ',
    email: 'IVAN@EXAMPLE.COM '
  });
  assert.equal(result.values.fullName, 'Иванов Иван Иванович');
  assert.equal(result.values.email, 'ivan@example.com');
});

test('отклоняет массив вместо объекта заявки', () => {
  const result = validateApplication([validApplication]);
  assert.equal(result.values, null);
  assert.ok(result.errors.form);
});

test('отклоняет ФИО длиннее допустимого предела', () => {
  const result = validateApplication({ ...validApplication, fullName: 'А'.repeat(101) });
  assert.equal(result.values, null);
  assert.ok(result.errors.fullName);
});
