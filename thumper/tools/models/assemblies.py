"""part id -> assembly id. Read straight from src/data/assemblies.js, so there is only one list to keep."""
import json
import os
import subprocess

_js = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'data', 'assemblies.js')
_src = "import('%s').then(m => console.log(JSON.stringify(Object.fromEntries(m.ASSEMBLIES.flatMap(a => m.partsOf(a).map(p => [p, a.id]))))))" % ('file://' + os.path.abspath(_js))
ASSEMBLY = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', _src]))
