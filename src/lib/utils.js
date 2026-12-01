// Calculate age from a date of birth like "2001-05-14"
export function getAge(dob) {
  const birth = new Date(dob)
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const monthDiff = today.getMonth() - birth.getMonth()
  // Birthday hasn't happened yet this year? Subtract 1
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) age--
  return age
}

// The latest date of birth allowed (exactly 18 years ago today), as "YYYY-MM-DD"
export function maxDobFor18() {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 18)
  return d.toISOString().split('T')[0]
}