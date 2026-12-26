"""Extract a small offline SVG subset of Google's Material Symbols Rounded.
Read the original font, codepoints and Apache 2.0 license from build/research.
This script only needs to run if changing the set of glyphs.
"""
from pathlib import Path
import json
import shutil
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

home = Path(__file__).resolve().parents[1]
src = home / 'build' / 'research'
font = TTFont(src / 'mat.ttf')
assert font['head'].unitsPerEm == 960
cmap = font.getBestCmap()
codes = dict(line.split() for line in (src / 'mat.codepoints').read_text().splitlines())
names = """home home
calendar calendar_month
report bar_chart
wallet wallet
ai auto_awesome
exchange currency_exchange
keys keyboard
palette colors
settings settings
gear settings
plus add
close close
back chevron_left
next chevron_right
down expand_more
up expand_less
ok check
eye visibility
hide visibility_off
food restaurant
coffee local_cafe
train subway
bag shopping_bag
basket shopping_basket
book menu_book
film movie
sub autorenew
phone smartphone
health medical_services
dots more_horiz
gift featured_seasonal_and_gifts
coin savings
job work
move swap_horiz
erase backspace
send send
edit edit
bell notifications
moon dark_mode
search search
note receipt_long
key key
bank account_balance
pause pause
play play_arrow
trash delete
lock lock
ticket confirmation_number
cloud cloud
reset history
today today
vibrate vibration
brush palette
school school
cash payments
card credit_card
arrow arrow_forward
minus remove
tune tune
date calendar_today
yearBack keyboard_double_arrow_left
yearNext keyboard_double_arrow_right
fold layers
photo photo_library
trend trending_up
check check_circle
clock schedule
person person
wave graphic_eq
write edit_square"""
icons={}
for fill in [0,1]:
    glyphs = font.getGlyphSet(location={'opsz':24,'FILL':fill,'wght':420})
    for line in names.strip().splitlines():
        name,code=line.split()
        if fill and name not in ['home','calendar','wallet','report','check','ticket','note']:continue
        pen=SVGPathPen(glyphs,ntos=lambda x:str(round(x)))
        glyphs[cmap[int(codes[code],16)]].draw(pen)
        icons[name+('_solid' if fill else '')]=pen.getCommands()
assert all(icons.values())
output='// Google Material Symbols Rounded, Apache-2.0. Converted from glyphs by tools/material_symbols.py.\nconst paths='+json.dumps(icons,indent=1)+';\n'
(home/'src'/'symbols.js').write_text(output,encoding='utf-8')
shutil.copyfile(src/'LICENSE',home/'src'/'Material-Symbols-LICENSE.txt')
print('Material Symbols:',len(icons),len(output))
