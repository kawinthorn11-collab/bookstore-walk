import sys
from pathlib import Path
sys.argv.append('--l6-only')
exec(Path(__file__).with_name('build_district.py').read_text('utf8'))
