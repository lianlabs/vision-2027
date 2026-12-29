/* The seven scenes, in calendar order.
   lines: two rows of at most 16 characters. light and ink: LCD backlight and
   character color, pale on dark for the cold months and dark on bright for the warm ones, as real modules come. focus: the part of the photo to keep when cropping. */
(function () {
  'use strict';

  const PALE = '#f4f3ea', DARK = '#17190c';

  window.SCENES = [
    {
      id: 'bench', month: 'January', theme: 'Engineering', light: '#1f4488', ink: PALE, focus: {x: 0.36, y: 0.62},
      lines: ['Real fault.', 'Caught it.'],
      passes: 'My fault monitor catches a fault on real hardware, and I can explain every line of its code.',
      first: 'Wire up the temperature sensor and get one reading I trust.',
      alt: 'A small blue 16 by 2 LCD wired to an Arduino board with looping jumper wires.'
    },
    {
      id: 'ai', month: 'March', theme: 'AI', light: '#1d5673', ink: PALE, focus: {x: 0.55, y: 0.5},
      lines: ['No cloud needed.', 'It did the task.'],
      passes: 'A model on my own laptop sorts a week of internship postings, and I agree.',
      first: 'Sort one week by hand first, so I know what right looks like.',
      alt: 'A laptop glowing on a desk by a rainy window at night, with its network cable unplugged beside it.'
    },
    {
      id: 'sleep', month: 'May', theme: 'Health', light: '#43596f', ink: PALE, focus: {x: 0.52, y: 0.5},
      lines: ['Finals week.', 'Asleep by 1.'],
      passes: 'I am asleep by 1 a.m. every night of finals week.',
      first: 'Phone face down at 12:30, starting with the first week of classes.',
      alt: 'Someone asleep under a blue duvet at dawn, with a phone face down on a textbook beside the bed.'
    },
    {
      id: 'career', month: 'June', theme: 'Career', light: '#a9c144', ink: DARK, focus: {x: 0.5, y: 0.36},
      lines: ['Day one. Badge', 'works. Nervous.'],
      passes: 'I start a Summer 2027 engineering internship.',
      first: 'Tell one interview story out loud before anyone asks for it.',
      alt: 'A young man with a backpack, seen from behind, holding a badge in a sunlit lobby in front of security gates.'
    },
    {
      id: 'money', month: 'July', theme: 'Money', light: '#dcae3c', ink: DARK, focus: {x: 0.56, y: 0.45},
      lines: ['Paid Friday.', 'Saved some first'],
      passes: 'Part of every internship paycheck goes to savings before I spend any of it.',
      first: 'Set up the automatic transfer before the first payday.',
      alt: 'A hand resting on a backpack on a train seat, with low sun through the window.'
    },
    {
      id: 'trip', month: 'August', theme: 'Travel', light: '#e58a2b', ink: DARK, focus: {x: 0.47, y: 0.55},
      lines: ['Never been here.', 'Staying a while.'],
      passes: 'I spend at least one night somewhere I have never been.',
      first: 'Choose the place by spring break and tell someone.',
      alt: 'A stone path to an overlook above a river valley, with the sun touching the mountains.'
    },
    {
      id: 'dinner', month: 'November', theme: 'Independence', light: '#b53a1a', ink: PALE, focus: {x: 0.48, y: 0.5},
      lines: ['Dinner for four.', 'No recipe.'],
      passes: 'I cook dinner for three friends from memory.',
      first: 'Make the same dish every Sunday until I stop checking the recipe.',
      alt: 'Friends passing plates around a steaming pan of braised chicken in a small kitchen.'
    }
  ];
})();
