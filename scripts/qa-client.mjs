export async function mutationHeaders(context, base, action) {
 const headers = { Origin:new URL(base).origin };
 if (action === 'login' || action === 'setup') return headers;
 const response = await context.request.get(new URL('/admin',base).href);
 const csrf = (await response.text()).match(/<meta name="csrf-token" content="([a-f0-9]{64})"/)?.[1];
 if (!response.ok() || !csrf) throw new Error('QA session is missing its CSRF token');
 return { ...headers, 'X-CSRF-Token':csrf };
}
