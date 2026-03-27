import { LanguageInfo, ProgrammingLanguage } from '../types'

export const LANGUAGES: Record<ProgrammingLanguage, LanguageInfo> = {
  PYTHON: {
    language: 'PYTHON',
    monacoId: 'python',
    displayName: 'Python 3',
    icon: '🐍',
  },
  JAVASCRIPT: {
    language: 'JAVASCRIPT',
    monacoId: 'javascript',
    displayName: 'JavaScript',
    icon: '📜',
  },
  TYPESCRIPT: {
    language: 'TYPESCRIPT',
    monacoId: 'typescript',
    displayName: 'TypeScript',
    icon: '📘',
  },
  JAVA: {
    language: 'JAVA',
    monacoId: 'java',
    displayName: 'Java',
    icon: '☕',
  },
  GO: {
    language: 'GO',
    monacoId: 'go',
    displayName: 'Go',
    icon: '🐹',
  },
  CPP: {
    language: 'CPP',
    monacoId: 'cpp',
    displayName: 'C++',
    icon: '⚙️',
  },
  C: {
    language: 'C',
    monacoId: 'c',
    displayName: 'C',
    icon: '©️',
  },
  RUST: {
    language: 'RUST',
    monacoId: 'rust',
    displayName: 'Rust',
    icon: '🦀',
  },
  KOTLIN: {
    language: 'KOTLIN',
    monacoId: 'kotlin',
    displayName: 'Kotlin',
    icon: '🎯',
  },
  SWIFT: {
    language: 'SWIFT',
    monacoId: 'swift',
    displayName: 'Swift',
    icon: '🍎',
  },
}

export const LANGUAGE_TEMPLATES: Record<ProgrammingLanguage, string> = {
  PYTHON: `def solve(n):
    """
    Solve the problem.
    """
    pass

# Read input
n = int(input())

# Solve and print
print(solve(n))
`,
  JAVASCRIPT: `function solve(n) {
  // Solve the problem
  return n;
}

// Read input (if using Node.js stdin)
const n = parseInt(readline());

// Solve and print
console.log(solve(n));
`,
  TYPESCRIPT: `function solve(n: number): number {
  // Solve the problem
  return n;
}

// Read input
const n = parseInt(readline());

// Solve and print
console.log(solve(n));
`,
  JAVA: `public class Solution {
  public static void main(String[] args) {
    // Your code here
  }
}
`,
  GO: `package main

import (
  "fmt"
)

func main() {
  // Your code here
  fmt.Println("Hello")
}
`,
  CPP: `#include <iostream>
using namespace std;

int main() {
  // Your code here
  return 0;
}
`,
  C: `#include <stdio.h>

int main() {
  // Your code here
  return 0;
}
`,
  RUST: `fn main() {
  // Your code here
  println!("Hello");
}
`,
  KOTLIN: `fun main() {
  // Your code here
  println("Hello")
}
`,
  SWIFT: `import Foundation

print("Hello, World!")
`,
}

export const getLanguageConfig = (language: ProgrammingLanguage): LanguageInfo => {
  return LANGUAGES[language]
}

export const getLanguageTemplate = (language: ProgrammingLanguage): string => {
  return LANGUAGE_TEMPLATES[language]
}
