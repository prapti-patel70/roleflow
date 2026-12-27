export function setSignedInUserId(uid) {
  if (uid) localStorage.setItem('firebaseUid', uid)
  else localStorage.removeItem('firebaseUid')
}

export function getUserId() {
  const signedIn = localStorage.getItem('firebaseUid')
  if (signedIn) return signedIn
  let userId = localStorage.getItem('userId')
  if (!userId) {
    userId = 'user_' + Math.random().toString(36).substring(2, 15)
    localStorage.setItem('userId', userId)
  }
  return userId
}
