// Metadado de recurso protegido (RFC 9728): diz ao Claude que o login do conector é o Auth do Supabase do CRM.
import type { IncomingMessage, ServerResponse } from 'node:http'

export default function handler(req: IncomingMessage, res: ServerResponse) {
  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' })
  res.end(
    JSON.stringify({
      resource: `https://${req.headers.host}/api/mcp`,
      authorization_servers: [`${process.env.VITE_SUPABASE_URL}/auth/v1`],
      scopes_supported: ['email'],
      bearer_methods_supported: ['header'],
    }),
  )
}
