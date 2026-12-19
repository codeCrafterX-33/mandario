const descriptions: Record<string, string> = {
  "teacher-and-student": "One person stands beside a chalkboard holding an open book. Another sits at a desk and looks up.",
  "tea-and-coffee": "A shallow bowl of amber liquid sits beside loose leaves on the left. A tall mug of dark liquid sits beside roasted beans on the right.",
  "red-bicycle": "Two bicycles rest against a wall. The one on the left is red and the one on the right is green.",
  "near-and-far-apples": "A hand points to a single apple near the front of the table. A basket of apples sits farther away.",
  "writing-characters": "A person is putting a pen to an open notebook, with a book lying closed nearby.",
};

export function miniCoursePicture(key?: string) {
  const alt = key ? descriptions[key] : undefined;
  return alt ? { src: `/images/mandario/revision/${key}.webp`, alt } : undefined;
}
