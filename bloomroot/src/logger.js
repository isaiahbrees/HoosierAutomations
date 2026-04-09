const c = {
  reset:   '\x1b[0m',
  dim:     '\x1b[2m',
  bold:    '\x1b[1m',
  cyan:    '\x1b[36m',
  green:   '\x1b[32m',
  yellow:  '\x1b[33m',
  red:     '\x1b[31m',
  magenta: '\x1b[35m',
};

function ts() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

export const log = {
  info:    (msg) => console.log (`${c.dim}[${ts()}]${c.reset} ${c.cyan}INFO ${c.reset} ${msg}`),
  success: (msg) => console.log (`${c.dim}[${ts()}]${c.reset} ${c.green}OK   ${c.reset} ${msg}`),
  warn:    (msg) => console.log (`${c.dim}[${ts()}]${c.reset} ${c.yellow}WARN ${c.reset} ${msg}`),
  error:   (msg) => console.error(`${c.dim}[${ts()}]${c.reset} ${c.red}ERROR${c.reset} ${msg}`),
  bold:    (msg) => console.log (`${c.bold}${msg}${c.reset}`),
  divider: ()    => console.log (`${c.dim}${'─'.repeat(60)}${c.reset}`),
};
