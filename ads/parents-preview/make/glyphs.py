"""Outlines of the words that stand on the table as solid letters. HarfBuzz joins Hindi and Telugu letters correctly."""
import json, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.ttLib.removeOverlaps import removeOverlaps
F='npm/node_modules/@fontsource/'
FONTS=dict(la='baloo-2/files/baloo-2-latin-800-normal.woff2',hi='baloo-2/files/baloo-2-devanagari-800-normal.woff2',te='baloo-tammudu-2/files/baloo-tammudu-2-telugu-700-normal.woff2')
WORDS=[('la',c) for c in ['0','1','2','3','4','8','12','=','×','÷','?','Why?','100','Half','B','o','d','h','Free','16']]+[('hi','आधा'),('te','సగం')]
out={}
for k,p in FONTS.items():
    t=TTFont(F+p); t.flavor=None; removeOverlaps(t); t.save(f'data/{k}.ttf')  # merged outlines, or the holes in d and 8 fill up
for k,w in WORDS:
    face=hb.Face(hb.Blob.from_file_path(f'data/{k}.ttf')); font=hb.Font(face); u=face.upem
    b=hb.Buffer(); b.add_str(w); b.guess_segment_properties(); hb.shape(font,b)
    x=0; gl=[]
    for i,q in zip(b.glyph_infos,b.glyph_positions):
        c=[]
        def pt(a,b_): return [round((x+q.x_offset+a)/u,5),round((q.y_offset+b_)/u,5)]
        class P: pass
        f=hb.DrawFuncs()
        f.set_move_to_func(lambda a,b_,_:c.append(['M',*pt(a,b_)])); f.set_line_to_func(lambda a,b_,_:c.append(['L',*pt(a,b_)]))
        f.set_quadratic_to_func(lambda a,b_,a2,b2,_:c.append(['Q',*pt(a,b_),*pt(a2,b2)])); f.set_cubic_to_func(lambda a,b_,a1,b1,a2,b2,_:c.append(['C',*pt(a,b_),*pt(a1,b1),*pt(a2,b2)]))
        f.set_close_path_func(lambda _:c.append(['Z'])); font.draw_glyph(i.codepoint,f); x+=q.x_advance
        assert i.codepoint!=0,(w,'missing letter')
        if c: gl.append(c)
    out[w]=dict(width=round(x/u,5),glyphs=gl)
json.dump(out,open('data/glyphs.json','w')); print({w:(len(v['glyphs']),v['width']) for w,v in out.items()})
