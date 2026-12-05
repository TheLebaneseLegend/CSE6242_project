"""Launch the dashboard from its project folder (avoids file:// data restrictions)."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import os, webbrowser

os.chdir(Path(__file__).resolve().parent)
url = 'http://localhost:8000/'
print('Opening',url)
webbrowser.open(url)
ThreadingHTTPServer(('localhost',8000),SimpleHTTPRequestHandler).serve_forever()
