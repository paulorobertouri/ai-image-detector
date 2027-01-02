import { Moon, Sun } from 'lucide-react';

import { useTheme } from '@/common/ThemeContext';

export const ThemeToggle: React.FC = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      type='button'
      aria-label='Toggle theme'
      onClick={toggleTheme}
      className='flex h-10 w-10 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 lg:w-auto lg:px-3 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
    >
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
      <span className='hidden text-xs font-semibold lg:inline'>
        {theme === 'dark' ? 'Dark' : 'Light'}
      </span>
    </button>
  );
};
