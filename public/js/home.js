'use strict';

const reviews = [
  {
    text: '«После занятий перестала бояться говорить. Уроки понятные, а преподаватель поддерживает на каждом этапе.»',
    name: 'Мария В.',
    course: 'Английский язык',
    initials: 'М'
  },
  {
    text: '«Нравится, что можно заниматься в небольшой группе. На уроке хватает времени и на практику, и на вопросы.»',
    name: 'Александр К.',
    course: 'Китайский язык',
    initials: 'А'
  },
  {
    text: '«Готовилась к поездке в Италию и уже на отдыхе смогла спокойно общаться в кафе и магазинах.»',
    name: 'Екатерина Л.',
    course: 'Итальянский язык',
    initials: 'Е'
  }
];

document.addEventListener('DOMContentLoaded', () => {
  const text = document.querySelector('[data-review-text]');
  const name = document.querySelector('[data-review-name]');
  const course = document.querySelector('[data-review-course]');
  const initials = document.querySelector('[data-review-initials]');
  const dots = [...document.querySelectorAll('[data-review-dot]')];
  const previous = document.querySelector('[data-review-prev]');
  const next = document.querySelector('[data-review-next]');
  if (!text || !name || !course || !initials || dots.length === 0) return;

  let activeIndex = 0;
  const showReview = (index) => {
    activeIndex = (index + reviews.length) % reviews.length;
    const review = reviews[activeIndex];
    text.textContent = review.text;
    name.textContent = review.name;
    course.textContent = review.course;
    initials.textContent = review.initials;
    dots.forEach((dot, dotIndex) => {
      const active = dotIndex === activeIndex;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-pressed', String(active));
    });
  };

  previous?.addEventListener('click', () => showReview(activeIndex - 1));
  next?.addEventListener('click', () => showReview(activeIndex + 1));
  dots.forEach((dot, index) => dot.addEventListener('click', () => showReview(index)));
  showReview(0);
});
