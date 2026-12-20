export function requireAuth(client) {
  if (!client?.authStore?.isValid) {
    throw new Error('Not logged in. Run: pccli auth login');
  }
}
