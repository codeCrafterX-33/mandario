const descriptions: Record<string, string> = {
  "teacher-and-student": "One person stands beside a chalkboard holding an open book. Another sits at a desk and looks up.",
  "tea-and-coffee": "A shallow bowl of amber liquid sits beside loose leaves on the left. A tall mug of dark liquid sits beside roasted beans on the right.",
  "red-bicycle": "Two bicycles rest against a wall. The one on the left is red and the one on the right is green.",
  "near-and-far-apples": "A hand points to a single apple near the front of the table. A basket of apples sits farther away.",
  "writing-characters": "A person is putting a pen to an open notebook, with a book lying closed nearby.",
};

const idiomDescriptions: Record<string, string> = {
  "snake-legs": "A painter adds a little foot to an ink drawing of a snake.",
  "waiting-by-tree": "A farmer leaves a hoe by a tree stump and waits beside an empty path.",
  "frog-in-well": "A frog looks up through the round opening of a stone well.",
  "repairing-sheep-pen": "A keeper ties a wooden slat across a gap in a fence to keep the remaining sheep inside.",
};

export function miniCoursePicture(key?: string) {
  if (!key) return undefined;
  const storyAlt = idiomDescriptions[key];
  if (storyAlt) return { src: `/images/mandario/mini-courses/chinese-idioms/${key}.webp`, alt: storyAlt };

  const alt = descriptions[key];
  return alt ? { src: `/images/mandario/revision/${key}.webp`, alt } : undefined;
}
