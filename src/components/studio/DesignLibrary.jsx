import { Download, FolderOpen, RotateCcw, Save, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { FAMILIES } from '../../generator'

/** Save, restore, delete, export and import designs. */
export default function DesignLibrary({ studio }) {
  const { design, saved, save, remove, restore, exportJSON, importFile } = studio
  const [name, setName] = useState('')
  const file = useRef()

  const onSave = (e) => {
    e.preventDefault()
    if (save(name)) setName('')
  }

  return (
    <div className="space-y-5">
      <form onSubmit={onSave} className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          placeholder={`${FAMILIES[design.family].name} · ${design.seed}`}
          aria-label="Design name"
          className="min-w-0 flex-1 rounded-full border border-white/10 bg-night/40 px-4 py-2 text-sm text-ivory outline-none placeholder:text-ivory/55 focus:border-marigold/50"
        />
        <button
          type="submit"
          className="flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-rose to-saffron px-4 py-2 text-sm font-semibold text-night"
        >
          <Save size={15} /> Save
        </button>
      </form>

      <div>
        <p className="mb-2 text-[10px] tracking-[0.3em] text-turquoise uppercase">Saved designs ({saved.length})</p>
        {saved.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/10 p-4 text-center text-xs text-ivory/60">
            Nothing saved yet. Name your design and press Save.
          </p>
        ) : (
          <ul className="max-h-56 space-y-1 overflow-y-auto pr-1" aria-label="Saved designs">
            {saved.map((e) => (
              <li key={e.id} className="flex items-center gap-2 rounded-2xl border border-white/5 bg-white/[0.03] px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ivory/90">{e.name}</span>
                  <span className="block truncate text-[10px] text-ivory/60">
                    {FAMILIES[e.design.family].name} · {e.design.seed} · {new Date(e.createdAt).toLocaleDateString()}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => restore(e)}
                  aria-label={`Restore ${e.name}`}
                  title="Restore"
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-turquoise transition hover:bg-white/10"
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => remove(e.id)}
                  aria-label={`Delete ${e.name}`}
                  title="Delete"
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-ivory/55 transition hover:bg-white/10 hover:text-rose"
                >
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => exportJSON(name)}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 px-3 py-2 text-xs font-semibold text-ivory/80 transition hover:border-turquoise/60 hover:text-turquoise"
        >
          <Download size={14} /> Export JSON
        </button>
        <button
          type="button"
          onClick={() => file.current?.click()}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 px-3 py-2 text-xs font-semibold text-ivory/80 transition hover:border-turquoise/60 hover:text-turquoise"
        >
          <FolderOpen size={14} /> Import JSON
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="hidden"
          data-testid="design-import"
          onChange={(e) => {
            importFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
    </div>
  )
}
