with open('multiplication_quiz.html', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Insert opening div after <body> (line 8)
lines.insert(9, '\n<div class="app-container">\n\n')

# Find the line with </script> near the end and add closing div before </body>
for i in range(len(lines) - 1, -1, -1):
    if '</script>' in lines[i] and i < len(lines) - 5:
        # Found the closing script tag, add closing div before </body>
        for j in range(i, len(lines)):
            if '</body>' in lines[j]:
                lines.insert(j, '\n  </div>\n')
                break
        break

with open('multiplication_quiz.html', 'w', encoding='utf-8') as f:
    f.writelines(lines)

print("Fixed!")
