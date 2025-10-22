// coloration syntaxique auto pour blocs de code
document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('pre code').forEach(block => {
        const code = block.textContent;
        const language = block.className.match(/language-(\w+)/)?.[1] || 'css';
        
        let highlighted = code;
        if (language === 'css') {
            highlighted = highlightCSS(code);
        } else if (language === 'javascript' || language === 'js') {
            highlighted = highlightJavaScript(code);
        }
        
        block.innerHTML = highlighted;
    });
});

function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

// échappe le HTML mais préserve les guillemets simples et doubles
function escapeHtmlNoQuotes(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;'
    };
    return text.replace(/[&<>]/g, m => map[m]);
}

function highlightCSS(code) {
    // protéger les chaînes de caractères avant escapeHtml
    const strings = [];
    code = code.replace(/'[^']*'|"[^"]*"/g, (match) => {
        const placeholder = `__STRING_${strings.length}__`;
        strings.push(match);
        return placeholder;
    });
    
    code = escapeHtml(code);
    
    // restaurer les chaînes avec coloration mais sans convertir les quotes en entités
    strings.forEach((str, index) => {
        // str inclut les quotes d'origine, par ex. '' ou "..."
        const escapedStr = escapeHtmlNoQuotes(str);
        code = code.replace(`__STRING_${index}__`, `<span class="string">${escapedStr}</span>`);
    });

    // s'assurer que les entités pour les quotes à l'intérieur des strings sont transformées
    // (dans certains cas précédents elles pouvaient rester encodées) — on ne touche qu'aux quotes
    code = code.replace(/<span class="string">([\s\S]*?)<\/span>/g, (m, inner) => {
        // décoder les entités pour les quotes, même si elles ont été double-échappées
        const fixed = inner
            .replace(/&(?:amp;)?(?:#0?39|#039|#39);/g, "'")
            .replace(/&(?:amp;)?quot;/g, '"');
        return `<span class="string">${fixed}</span>`;
    });
    
    return code
        .replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="comment">$1</span>')
        .replace(/([.#@][\w-]+)(\s*)(\{)/g, '<span class="selector">$1</span>$2$3')
        .replace(/(@keyframes|@media|@import)/g, '<span class="at-rule">$1</span>')
        .replace(/(::?[\w-]+)/g, '<span class="pseudo">$1</span>')
        .replace(/(\n\s*)([\w-]+)(\s*):/g, '$1<span class="property">$2</span>$3:')
        .replace(/:\s*([^;\n}]+)/g, (match, value, offset, string) => {
            // verif si ":" fait partie d'un pseudo-sélecteur CSS
            const before = string.substring(Math.max(0, offset - 50), offset);
            if (before.match(/<span class="pseudo">[^<]*$/)) {
                return ':' + value;
            }
            
            value = value
                .replace(/(\d+\.?\d*)(px|em|rem|%|s|ms|vh|vw|deg|fr)?/g, '<span class="number">$1$2</span>')
                .replace(/\b(calc|translateX|translateY|translate|scale|rotate|linear-gradient|radial-gradient|cubic-bezier|rgba?|hsla?|var|minmax|repeat|url|clamp)\(/g, '<span class="function">$1</span>(')
                .replace(/\b(none|auto|infinite|forwards|backwards|both|ease-in-out|ease-in|ease-out|ease|linear|step-start|step-end|transparent|hidden|visible|flex|grid|block|inline-block|inline|relative|absolute|fixed|sticky|pointer|nowrap|wrap|center|left|right|top|bottom|middle|baseline|space-between|space-around|space-evenly)\b/g, '<span class="keyword">$1</span>');
            return ': ' + value;
        })
        .replace(/(#[0-9a-fA-F]{3,8})/g, '<span class="color">$1</span>');
}

function highlightJavaScript(code) {
    const tokens = [];
    let current = '';
    let mode = 'normal';
    let stringChar = '';
    let i = 0;
    
    function addToken(type) {
        if (current) {
            tokens.push({ type, text: current });
            current = '';
        }
    }
    
    while (i < code.length) {
        const char = code[i];
        const nextChar = code[i + 1] || '';
        
        if (mode === 'string') {
            current += char;
            if (char === '\\') {
                current += nextChar;
                i++;
            } else if (char === stringChar) {
                addToken('string');
                mode = 'normal';
            }
            i++;
            continue;
        }
        
        if (mode === 'lineComment') {
            current += char;
            if (char === '\n') {
                addToken('comment');
                mode = 'normal';
            }
            i++;
            continue;
        }
        
        if (mode === 'blockComment') {
            current += char;
            if (char === '*' && nextChar === '/') {
                current += nextChar;
                addToken('comment');
                mode = 'normal';
                i += 2;
                continue;
            }
            i++;
            continue;
        }
        
        if ((char === '"' || char === "'" || char === '`') && mode === 'normal') {
            addToken('normal');
            mode = 'string';
            stringChar = char;
            current += char;
            i++;
            continue;
        }
        
        if (char === '/' && nextChar === '/' && mode === 'normal') {
            addToken('normal');
            mode = 'lineComment';
            current += char + nextChar;
            i += 2;
            continue;
        }
        
        if (char === '/' && nextChar === '*' && mode === 'normal') {
            addToken('normal');
            mode = 'blockComment';
            current += char + nextChar;
            i += 2;
            continue;
        }
        
        if (/\s/.test(char) && mode === 'normal') {
            addToken('normal');
            tokens.push({ type: 'whitespace', text: char });
            i++;
            continue;
        }
        
        if (/[+\-*/%=<>!&|?:;.,[\]{}()]/.test(char) && mode === 'normal') {
            addToken('normal');
            tokens.push({ type: 'operator', text: char });
            i++;
            continue;
        }
        
        current += char;
        i++;
    }
    
    addToken('normal');
    
    const keywords = [
        'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 
        'do', 'break', 'continue', 'switch', 'case', 'default', 'new', 'this', 
        'true', 'false', 'null', 'undefined', 'typeof', 'instanceof', 'async', 
        'await', 'class', 'extends', 'static', 'import', 'export', 'from', 'as', 
        'try', 'catch', 'finally', 'throw', 'of', 'in'
    ];
    
    const builtins = [
        'document', 'window', 'console', 'Math', 'Date', 'Array', 'Object', 
        'String', 'Number', 'Boolean', 'parseInt', 'parseFloat', 'isNaN', 
        'isFinite', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 
        'requestAnimationFrame', 'cancelAnimationFrame', 'Promise', 'JSON'
    ];
    
    for (let j = 0; j < tokens.length; j++) {
        const token = tokens[j];
        const prevToken = tokens[j - 1];
        const prevToken2 = tokens[j - 2];
        const nextToken = tokens[j + 1];
        const nextToken2 = tokens[j + 2];
        
        if (token.type === 'normal') {
            const trimmed = token.text.trim();
            
            if (keywords.includes(trimmed)) {
                token.type = 'keyword';
            } else if (builtins.includes(trimmed)) {
                token.type = 'builtin';
            } else if (/^\d+(\.\d+)?$/.test(trimmed)) {
                token.type = 'number';
            } 
            // appels de méthode : obj.method(
            else if (prevToken && prevToken.text === '.' && nextToken && nextToken.text === '(') {
                token.type = 'method';
            }
            // propriété dans l'objet : clé:
            else if (nextToken && nextToken.text === ':') {
                token.type = 'property';
            }
            // déclaration de fonction : nom de fonction(
            else if (prevToken && prevToken.type === 'keyword' && prevToken.text === 'function' && nextToken && nextToken.text === '(') {
                token.type = 'function';
            }
            // var après const/let/var
            else if (prevToken && prevToken.type === 'keyword' && ['const', 'let', 'var'].includes(prevToken.text)) {
                token.type = 'variable';
            }
            // var dans la boucle for : for (let i
            else if (prevToken2 && prevToken2.type === 'keyword' && ['const', 'let', 'var'].includes(prevToken2.text)) {
                token.type = 'variable';
            }
            // paramètres dans la fonction : (param) ou (param,
            else if (prevToken && prevToken.text === '(' && /^[a-zA-Z_$][\w$]*$/.test(trimmed)) {
                token.type = 'variable';
            }
            else if (prevToken && prevToken.text === ',' && /^[a-zA-Z_$][\w$]*$/.test(trimmed)) {
                const beforeComma = tokens[j - 2];
                if (beforeComma && (beforeComma.type === 'variable' || beforeComma.text === '(')) {
                    token.type = 'variable';
                }
            }
        }
    }
    
    let result = '';
    for (const token of tokens) {
        let text = escapeHtml(token.text);
        
        if (token.type === 'whitespace' || token.type === 'normal') {
            result += text;
        } else {
            result += `<span class="${token.type}">${text}</span>`;
        }
    }
    
    return result;
}
