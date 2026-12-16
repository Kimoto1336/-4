'use strict';

const tariffLabels = { economy: 'Выгодный', comfort: 'Комфортный', intensive: 'Усиленный' };
const currencyFormatter = new Intl.NumberFormat('ru-RU');

document.addEventListener('DOMContentLoaded', async () => {
  const form = document.querySelector('#price-calculator');
  if (!form) return;

  const course = document.querySelector('#calc-course');
  const tariff = document.querySelector('#calc-tariff');
  const duration = document.querySelector('#calc-duration');
  const lessons = document.querySelector('#calc-lessons');
  const lessonsOutput = document.querySelector('#calc-lessons-output');
  const total = document.querySelector('#calc-total');
  const details = document.querySelector('#calc-details');
  let coursePrices = {};

  const recalculate = () => {
    const courseId = course.value;
    const tariffId = tariff.value;
    const lessonCount = Number(lessons.value);
    const price = coursePrices[courseId]?.[tariffId];

    if (!Number.isFinite(price) || !Number.isInteger(lessonCount) || lessonCount < 8 || lessonCount > 15) {
      total.textContent = '—';
      details.textContent = 'Проверьте выбранные параметры.';
      return;
    }

    lessonsOutput.value = String(lessonCount);
    lessonsOutput.textContent = String(lessonCount);
    total.textContent = `${currencyFormatter.format(price * lessonCount)} ₽`;
    details.textContent = `${currencyFormatter.format(price)} ₽ × ${lessonCount} занятий · ${tariffLabels[tariffId].toLowerCase()} тариф · ${duration.value} мин.`;
  };

  try {
    const response = await fetch('/api/courses', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Не удалось получить данные курсов.');
    const catalog = await response.json();
    coursePrices = Object.fromEntries(catalog.map((item) => [item.id, item.prices]));
    form.addEventListener('input', recalculate);
    form.addEventListener('change', recalculate);
    recalculate();
  } catch (error) {
    total.textContent = '—';
    details.textContent = error.message || 'Калькулятор временно недоступен.';
  }
});
