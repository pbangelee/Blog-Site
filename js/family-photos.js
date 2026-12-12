/* Original photographs supplied by the family. Captions await their wording. */
window.JOURNAL_FAMILY_PHOTOS = [
  {
    "id": "family-01",
    "src": "images/family/KristinaBarron.com-318.jpg",
    "thumb": "images/family/family-01-hq-thumb.webp",
    "width": 1365,
    "height": 2047,
    "alt": "Two people embracing beside the ocean, wearing green and blue.",
    "largeWidth": 1365,
    "smallWidth": 560
  },
  {
    "id": "family-02",
    "src": "images/family/KristinaBarron.com-102.jpg",
    "thumb": "images/family/family-02-hq-thumb.webp",
    "width": 1362,
    "height": 2048,
    "alt": "A group of four posing together on the sand.",
    "largeWidth": 1362,
    "smallWidth": 559
  },
  {
    "id": "family-03",
    "src": "images/family/KristinaBarron.com-44.jpg",
    "thumb": "images/family/family-03-hq-thumb.webp",
    "width": 1365,
    "height": 2048,
    "alt": "A group posing beside the beach grasses.",
    "largeWidth": 1365,
    "smallWidth": 560
  },
  {
    "id": "family-04",
    "src": "images/family/family-04-large.webp",
    "thumb": "images/family/family-04-small.webp",
    "width": 1019,
    "height": 1520,
    "alt": "Four people posing together near the dunes.",
    "largeWidth": 1019,
    "smallWidth": 429
  },
  {
    "id": "family-05",
    "src": "images/family/KristinaBarron.com-239.jpg",
    "thumb": "images/family/family-05-hq-thumb.webp",
    "width": 1362,
    "height": 2048,
    "alt": "Two people standing together by the waves.",
    "largeWidth": 1362,
    "smallWidth": 559
  },
  {
    "id": "family-06",
    "src": "images/family/family-06-large.webp",
    "thumb": "images/family/family-06-small.webp",
    "width": 1021,
    "height": 1531,
    "alt": "Four people standing together on the beach.",
    "largeWidth": 1021,
    "smallWidth": 427
  },
  {
    "id": "family-07",
    "src": "images/family/KristinaBarron.com-250.jpg",
    "thumb": "images/family/family-07-hq-thumb.webp",
    "width": 1365,
    "height": 2048,
    "alt": "A group in coordinated colors posing beside the ocean.",
    "largeWidth": 1365,
    "smallWidth": 560
  },
  {
    "id": "family-08",
    "src": "images/family/family-08-large.webp",
    "thumb": "images/family/family-08-small.webp",
    "width": 1184,
    "height": 781,
    "alt": "A group portrait beside the beach grasses.",
    "largeWidth": 1184,
    "smallWidth": 640
  },
  {
    "id": "family-09",
    "src": "images/family/KristinaBarron.com-178.jpg",
    "thumb": "images/family/family-09-hq-thumb.webp",
    "width": 2048,
    "height": 1365,
    "alt": "A group laughing together near the dunes.",
    "largeWidth": 2048,
    "smallWidth": 840
  },
  {
    "id": "family-10",
    "src": "images/family/KristinaBarron.com-321.jpg",
    "thumb": "images/family/family-10-hq-thumb.webp",
    "width": 1365,
    "height": 2048,
    "alt": "Two people holding hands as they walk along the water.",
    "largeWidth": 1365,
    "smallWidth": 560
  },
  {
    "id": "family-11",
    "src": "images/family/KristinaBarron.com-322.jpg",
    "thumb": "images/family/family-11-hq-thumb.webp",
    "width": 1365,
    "height": 2047,
    "alt": "Two people walking together beside the waves.",
    "largeWidth": 1365,
    "smallWidth": 560
  },
  {
    "id": "family-12",
    "src": "images/family/family-12-large.webp",
    "thumb": "images/family/family-12-small.webp",
    "width": 935,
    "height": 1663,
    "alt": "Two people looking at each other beside the ocean.",
    "largeWidth": 935,
    "smallWidth": 360
  },
  {
    "id": "family-13",
    "src": "images/family/KristinaBarron.com-146.jpg",
    "thumb": "images/family/family-13-hq-thumb.webp",
    "width": 2048,
    "height": 1365,
    "alt": "A large group portrait on the beach.",
    "largeWidth": 2048,
    "smallWidth": 840
  },
  {
    "id": "family-14",
    "src": "images/family/family-14-large.webp",
    "thumb": "images/family/family-14-small.webp",
    "width": 2048,
    "height": 1365,
    "alt": "Two people embracing with the waves in the background.",
    "largeWidth": 2048,
    "smallWidth": 640
  },
  {
    "id": "family-15",
    "src": "images/family/KristinaBarron.com-253.jpg",
    "thumb": "images/family/family-15-hq-thumb.webp",
    "width": 2048,
    "height": 1365,
    "alt": "A group posing together with the ocean behind them.",
    "largeWidth": 2048,
    "smallWidth": 840
  }
];

// Album sections follow the family's requested groups. Photo indexes are zero-based.
// Names and household captions remain placeholders until supplied by the family.
window.JOURNAL_FAMILY_GROUPS = [
 {id:'us',title:'The two of us',photos:[0,4,9,10,11,13]},
 {id:'original-kids',title:'Our children',photos:[8,14,6]},
 {id:'grandkids',title:'Our grandkids',photos:[2,1,12]}
];

// "Our families" is hidden for now. Its photographs are still in images/family/ and in the list above
// (photos 4, 6 and 8 here; photo 3 now lives in Our grandkids). To bring the section back, add this line
// to JOURNAL_FAMILY_GROUPS above:
//   {id:'families',title:'Our families',photos:[3,5,7]},

// Keep the bundled order, with new photos appended within the group they were added to.
window.JournalFamilyPhotos = {
  groups(rows, { includeHidden = false } = {}) {
    return window.JOURNAL_FAMILY_GROUPS.map(group => {
      const bundled = group.photos.map(index => window.JOURNAL_FAMILY_PHOTOS[index]).filter(Boolean);
      const added = [...rows.values()]
        .filter(row => row.album_group === group.id)
        .sort((a, b) => a.added_at.localeCompare(b.added_at) || a.slot.localeCompare(b.slot))
        .map(row => ({ id: row.slot, alt: row.alt, width: 1200, height: 800 }));
      return { ...group, photos: [...bundled, ...added].filter(photo => includeHidden || !rows.get(photo.id)?.hidden) };
    });
  }
};
