/** Prints a short code's address and grid as JSON for draw_gateway.py. With no code, it chooses an even one. */
import { codeGrid, fairestCode, shortLinkUrl } from '../../../utils/engravedCode';

const code = process.argv[2] ?? fairestCode();
console.log(JSON.stringify({ code, url: shortLinkUrl(code), grid: codeGrid(code) }));
