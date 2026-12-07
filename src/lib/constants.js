// Fixed lists used across the app (one place to change them)

export const CITIES = [
  'Bengaluru', 'Hyderabad', 'Pune', 'Chennai', 'Mumbai',
  'Delhi NCR', 'Kolkata', 'Ahmedabad', 'Other',
]

export const GENDERS = [
  { value: 'man', label: 'Man' },
  { value: 'woman', label: 'Woman' },
  { value: 'non_binary', label: 'Non-binary' },
]

export const INTENTS = [
  { value: 'serious', label: 'Something serious', desc: 'Looking for a long-term relationship' },
  { value: 'open', label: 'Open to explore', desc: 'Seeing where things go' },
  { value: 'marriage', label: 'Marriage-minded', desc: 'Ready to settle down in the next few years' },
  { value: 'new_in_city', label: 'New in city', desc: 'Just moved here, open to friends and dating' },
]

export const INTERESTS = [
  'Trekking', 'Coffee', 'Cooking', 'Reading', 'Music', 'Movies', 'Gaming',
  'Fitness', 'Travel', 'Photography', 'Dancing', 'Startups', 'Coding',
  'Cricket', 'Football', 'Art', 'Board games', 'Foodie', 'Yoga', 'Pets',
]

export const PROMPTS = [
  'A perfect Sunday for me is...',
  'I geek out about...',
  'The way to win me over is...',
  'My most controversial opinion is...',
  'I recently moved to this city and...',
  'My friends would describe me as...',
  'A green flag I look for is...',
  "We'll get along if...",
  'My simple pleasures are...',
  'Two truths and a lie...',
]

export const MIN_PHOTOS = 2
export const MAX_PHOTOS = 6
export const MIN_INTERESTS = 3
export const MAX_INTERESTS = 5
export const REPORT_REASONS = [
  { value: 'fake_profile', label: 'Fake profile or scam' },
  { value: 'harassment', label: 'Harassment or abusive messages' },
  { value: 'inappropriate_content', label: 'Inappropriate photos or content' },
  { value: 'spam', label: 'Spam or selling something' },
  { value: 'underage', label: 'Seems to be under 18' },
  { value: 'other', label: 'Something else' },
]

// Public, first-date-friendly spots in Bengaluru, tagged by interest
export const DATE_SPOTS = [
  { name: 'Third Wave Coffee', area: 'Koramangala', tags: ['Coffee', 'Startups'] },
  { name: 'Cubbon Park morning walk', area: 'Cubbon Park', tags: ['Fitness', 'Photography', 'Yoga'] },
  { name: 'Lalbagh Botanical Garden', area: 'Jayanagar', tags: ['Photography', 'Travel', 'Art'] },
  { name: 'Blossom Book House', area: 'Church Street', tags: ['Reading'] },
  { name: 'A board-game café', area: 'Indiranagar', tags: ['Board games', 'Gaming'] },
  { name: 'VV Puram Food Street', area: 'Basavanagudi', tags: ['Foodie', 'Cooking'] },
  { name: 'Museum of Art & Photography (MAP)', area: 'Kasturba Road', tags: ['Art', 'Photography'] },
  { name: 'Ranga Shankara (a play)', area: 'JP Nagar', tags: ['Art', 'Movies', 'Dancing'] },
  { name: 'Sankey Tank evening walk', area: 'Malleshwaram', tags: ['Fitness', 'Pets'] },
  { name: 'Airlines Hotel (dosa and coffee)', area: 'Lavelle Road', tags: ['Foodie', 'Coffee'] },
  { name: 'A movie at a nearby mall', area: 'Any mall', tags: ['Movies'] },
  { name: 'Live music café', area: 'Church Street', tags: ['Music', 'Dancing'] },
]