import { auth } from './firebase';

export async function getAuthIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with a verified Google account first.');
  }
  return user.getIdToken();
}

export async function authedFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  const token = await getAuthIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(input, {
    ...init,
    headers,
  });
}
