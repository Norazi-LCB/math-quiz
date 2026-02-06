import os
import subprocess
import sys
import shutil

def main():
    # Determine the directory of the executable or script
    if getattr(sys, 'frozen', False):
        # Running as compiled .exe
        application_path = os.path.dirname(sys.executable)
    else:
        # Running as .py script
        application_path = os.path.dirname(os.path.abspath(__file__))

    html_file = os.path.join(application_path, 'multiplication_quiz.html')

    # Ensure the file exists
    if not os.path.exists(html_file):
        import ctypes
        ctypes.windll.user32.MessageBoxW(0, f"Could not find multiplication_quiz.html in {application_path}", "Error", 0x10)
        return

    # Prepare the file URL
    file_url = f"file:///{html_file.replace(os.sep, '/')}"

    # Try to find Edge
    edge_paths = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    ]
    
    edge_exe = None
    for path in edge_paths:
        if os.path.exists(path):
            edge_exe = path
            break
    
    # Command to launch
    if edge_exe:
        cmd = [edge_exe, f'--app={file_url}']
        subprocess.Popen(cmd)
    else:
        # Fallback: try to run 'msedge' from PATH
        try:
            subprocess.Popen(f'msedge --app="{file_url}"', shell=True)
        except:
            # Last resort: just open default browser
            os.startfile(html_file)

if __name__ == "__main__":
    main()
