import Box from '@mui/material/Box'

const INLINE_RE = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/g

function renderInline(text, keyPrefix) {
  const nodes = []
  let last = 0
  let m
  let i = 0
  INLINE_RE.lastIndex = 0
  while ((m = INLINE_RE.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index))
    const tok = m[0]
    if (tok.startsWith('**')) {
      nodes.push(
        <Box component="strong" key={`${keyPrefix}-${i++}`} sx={{ display: 'inline', fontWeight: 700 }}>
          {tok.slice(2, -2)}
        </Box>,
      )
    } else if (tok.startsWith('`')) {
      nodes.push(
        <Box
          component="code"
          key={`${keyPrefix}-${i++}`}
          sx={{
            display: 'inline',
            fontFamily: 'monospace',
            fontSize: '0.92em',
            px: 0.4,
            py: 0.1,
            borderRadius: 0.5,
            bgcolor: 'rgba(255,255,255,0.12)',
          }}
        >
          {tok.slice(1, -1)}
        </Box>,
      )
    } else if (tok.startsWith('[')) {
      const link = tok.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/)
      if (link) {
        nodes.push(
          <Box
            component="a"
            key={`${keyPrefix}-${i++}`}
            href={link[2]}
            target="_blank"
            rel="noreferrer"
            sx={{ display: 'inline', color: '#90caf9', textDecoration: 'underline' }}
          >
            {link[1]}
          </Box>,
        )
      } else {
        nodes.push(tok)
      }
    } else {
      nodes.push(
        <Box component="em" key={`${keyPrefix}-${i++}`} sx={{ display: 'inline', fontStyle: 'italic' }}>
          {tok.slice(1, -1)}
        </Box>,
      )
    }
    last = m.index + tok.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

const isHeading = (line) => /^#{1,4}\s+/.test(line)
const isBullet = (line) => /^\s*[-*•]\s+/.test(line)
const isOrdered = (line) => /^\s*\d+[.)]\s+/.test(line)
const isRule = (line) => /^\s*(---|\*\*\*|___)\s*$/.test(line)
const isFence = (line) => /^```/.test(line.trim())

export default function Markdown({ text }) {
  const lines = String(text || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
  const blocks = []
  let i = 0
  let key = 0
  while (i < lines.length) {
    const line = lines[i]
    if (isFence(line)) {
      const code = []
      i += 1
      while (i < lines.length && !isFence(lines[i])) {
        code.push(lines[i])
        i += 1
      }
      i += 1
      blocks.push(
        <Box
          component="pre"
          key={key++}
          sx={{
            m: 0,
            p: 0.75,
            bgcolor: 'rgba(0,0,0,0.45)',
            borderRadius: 1,
            fontSize: 10.5,
            fontFamily: 'monospace',
            overflowX: 'auto',
            whiteSpace: 'pre',
          }}
        >
          <code>{code.join('\n')}</code>
        </Box>,
      )
      continue
    }
    const heading = line.match(/^(#{1,4})\s+(.*)$/)
    if (heading) {
      blocks.push(
        <Box
          key={key++}
          sx={{ fontWeight: 700, fontSize: heading[1].length <= 2 ? 13 : 12, lineHeight: 1.3 }}
        >
          {renderInline(heading[2], `h${key}`)}
        </Box>,
      )
      i += 1
      continue
    }
    if (isBullet(line)) {
      const items = []
      while (i < lines.length && isBullet(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ''))
        i += 1
      }
      blocks.push(
        <Box component="ul" key={key++} sx={{ m: 0, pl: 2, '& li': { mb: 0.25 } }}>
          {items.map((it, j) => (
            <li key={j}>{renderInline(it, `ul${key}-${j}`)}</li>
          ))}
        </Box>,
      )
      continue
    }
    if (isOrdered(line)) {
      const items = []
      while (i < lines.length && isOrdered(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''))
        i += 1
      }
      blocks.push(
        <Box component="ol" key={key++} sx={{ m: 0, pl: 2.2, '& li': { mb: 0.25 } }}>
          {items.map((it, j) => (
            <li key={j}>{renderInline(it, `ol${key}-${j}`)}</li>
          ))}
        </Box>,
      )
      continue
    }
    if (isRule(line)) {
      blocks.push(
        <Box
          component="hr"
          key={key++}
          sx={{ border: 0, borderTop: '1px solid rgba(255,255,255,0.15)', my: 0.5, width: '100%' }}
        />,
      )
      i += 1
      continue
    }
    if (!line.trim()) {
      i += 1
      continue
    }
    const para = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !isFence(lines[i]) &&
      !isHeading(lines[i]) &&
      !isBullet(lines[i]) &&
      !isOrdered(lines[i]) &&
      !isRule(lines[i])
    ) {
      para.push(lines[i])
      i += 1
    }
    blocks.push(
      <Box key={key++} sx={{ whiteSpace: 'pre-wrap' }}>
        {renderInline(para.join('\n'), `p${key}`)}
      </Box>,
    )
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.6, lineHeight: 1.45 }}>{blocks}</Box>
  )
}
