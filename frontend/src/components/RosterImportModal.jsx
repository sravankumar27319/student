import React, { useState } from 'react';
import api from '../services/api';
import Modal from './Modal';
import { UploadCloud, Download, AlertTriangle, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import toast from 'react-hot-toast';

const RosterImportModal = ({ isOpen, onClose, onImported, departmentLabel = '' }) => {
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState('');
  const [previewData, setPreviewData] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [skipInvalid, setSkipInvalid] = useState(false);

  const resetState = () => {
    setCsvText('');
    setFileName('');
    setPreviewData(null);
    setSkipInvalid(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleDownloadSample = async () => {
    try {
      const res = await api.get('/roster/sample-csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'student-roster-sample.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Failed to download sample CSV');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setPreviewData(null);
    const reader = new FileReader();
    reader.onload = (evt) => {
      setCsvText(String(evt.target?.result || ''));
    };
    reader.readAsText(file);
  };

  const handlePreview = async () => {
    if (!csvText.trim()) {
      toast.error('Please upload a CSV file or paste CSV data first');
      return;
    }
    try {
      setLoadingPreview(true);
      const res = await api.post('/roster/preview', { csvText });
      if (res.data.success) {
        setPreviewData(res.data.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'CSV validation failed');
      setPreviewData(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleConfirmImport = async () => {
    try {
      setImporting(true);
      const res = await api.post('/roster/import', { csvText, skipInvalid });
      if (res.data.success) {
        toast.success(res.data.message);
        resetState();
        onImported && onImported();
        onClose();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const summary = previewData?.summary;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={`Import Official Student Roster${departmentLabel ? ` (${departmentLabel})` : ''}`}
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
          <div className="flex items-center space-x-2 text-slate-600">
            <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
            <span>
              Required columns: <code className="font-bold text-slate-800">roll_number, student_name, email, department, graduation_year, section</code> (optional: <code className="font-bold text-slate-800">cgpa</code>)
            </span>
          </div>
          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex items-center px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold rounded-lg transition-colors"
          >
            <Download className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
            Sample CSV
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer bg-slate-50/50 transition-colors">
            <UploadCloud className="w-7 h-7 text-indigo-600 mb-2" />
            <span className="font-bold text-slate-800">
              {fileName ? fileName : 'Choose a CSV file'}
            </span>
            <span className="text-[11px] text-slate-500 mt-1">Click to browse (.csv)</span>
            <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
          </label>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
              Or Paste CSV Data
            </label>
            <textarea
              rows={4}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setPreviewData(null);
              }}
              placeholder="roll_number,student_name,email,department,graduation_year,section"
              className="w-full p-2.5 border border-slate-200 rounded-xl font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handlePreview}
            disabled={loadingPreview || !csvText.trim()}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl disabled:opacity-50"
          >
            {loadingPreview ? 'Validating...' : 'Validate & Preview'}
          </button>
        </div>

        {previewData && (
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
                <p className="font-extrabold text-slate-900 text-sm">{summary.total}</p>
                <p className="text-[10px] text-slate-500 uppercase">Total Rows</p>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-center">
                <p className="font-extrabold text-emerald-700 text-sm">{summary.newCount}</p>
                <p className="text-[10px] text-emerald-600 uppercase">New</p>
              </div>
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-2.5 text-center">
                <p className="font-extrabold text-indigo-700 text-sm">{summary.updateCount}</p>
                <p className="text-[10px] text-indigo-600 uppercase">Updates</p>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-center">
                <p className="font-extrabold text-amber-700 text-sm">{summary.duplicateCount}</p>
                <p className="text-[10px] text-amber-600 uppercase">Duplicates</p>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-2.5 text-center">
                <p className="font-extrabold text-rose-700 text-sm">{summary.errorCount}</p>
                <p className="text-[10px] text-rose-600 uppercase">Errors</p>
              </div>
            </div>

            {previewData.errors.length > 0 && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 max-h-32 overflow-y-auto">
                <p className="font-bold text-rose-800 flex items-center mb-1">
                  <AlertTriangle className="w-3.5 h-3.5 mr-1.5" />
                  Validation Errors ({previewData.errors.length})
                </p>
                <ul className="space-y-0.5 text-rose-700 text-[11px]">
                  {previewData.errors.slice(0, 15).map((err, i) => (
                    <li key={i}>
                      Row {err.row} ({err.rollNumber || 'N/A'}): {err.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="overflow-x-auto max-h-56 border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-slate-50 sticky top-0 border-b border-slate-200">
                  <tr className="text-slate-500 uppercase font-bold">
                    <th className="py-2 px-3">Row</th>
                    <th className="py-2 px-3">Roll No</th>
                    <th className="py-2 px-3">Name</th>
                    <th className="py-2 px-3">Dept</th>
                    <th className="py-2 px-3">Batch / Sec</th>
                    <th className="py-2 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewData.preview.map((r, i) => (
                    <tr key={i} className={r.error ? 'bg-rose-50/40' : ''}>
                      <td className="py-1.5 px-3 text-slate-500">{r.row}</td>
                      <td className="py-1.5 px-3 font-bold text-slate-800">{r.rollNumber}</td>
                      <td className="py-1.5 px-3">{r.studentName}</td>
                      <td className="py-1.5 px-3">{r.department}</td>
                      <td className="py-1.5 px-3">{r.graduationYear} • {r.section}</td>
                      <td className="py-1.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            r.status === 'NEW'
                              ? 'bg-emerald-100 text-emerald-700'
                              : r.status === 'UPDATE'
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {previewData.errors.length > 0 ? (
                <label className="flex items-center space-x-2 text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipInvalid}
                    onChange={(e) => setSkipInvalid(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Skip invalid/duplicate rows and import {summary.validCount} valid record(s)</span>
                </label>
              ) : (
                <span className="text-emerald-700 font-bold flex items-center">
                  <CheckCircle2 className="w-4 h-4 mr-1.5" /> Ready to import {summary.validCount} record(s)
                </span>
              )}

              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={importing || summary.validCount === 0 || (previewData.errors.length > 0 && !skipInvalid)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl disabled:opacity-50"
              >
                {importing ? 'Importing...' : 'Confirm Import'}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default RosterImportModal;
