export const GlobalErrorPage = () => (
  <div className='flex min-h-screen flex-col items-center justify-center bg-gray-50 p-4 text-center dark:bg-slate-950'>
    <h1 className='mb-2 text-2xl font-bold text-gray-900 dark:text-slate-50'>
      Something went wrong
    </h1>
    <p className='mb-6 text-gray-600 dark:text-slate-400'>
      An unexpected error occurred. Please reload the page.
    </p>
    <button
      onClick={() => window.location.reload()}
      className='rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-500'
    >
      Reload Page
    </button>
  </div>
);
