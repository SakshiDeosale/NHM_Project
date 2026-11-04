
import React, { useState } from "react";


const guideSections = [
    {
        id: "login",
        title: "1. Login to the Application",
        icon: "bi bi-box-arrow-in-right",
        content: (
            <>
                <p>
                    To access the NHM Admin Dashboard, open the application login page.
                </p>
                <ol>
                    <li>Enter your registered username.</li>
                    <li>Enter your correct password.</li>
                    <li>Select Remember Me if you want to remember your login session.</li>
                    <li>Click the <strong>Sign In</strong> button.</li>
                </ol>
                <div className="guide-note">
                    <strong>Note:</strong> Only users with valid login credentials can
                    access the dashboard. Available features depend on your assigned role
                    and permissions.
                </div>
            </>
        ),
    },
    {
        id: "dashboard",
        title: "2. Dashboard",
        icon: "bi bi-speedometer2",
        content: (
            <>
                <p>
                    After successfully logging in, you will be redirected to the
                    Dashboard.
                </p>
                <h5>Main Circles</h5>
                <p>
                    At the top of the Dashboard, you can view the main Circle information
                    available in the system.
                </p>
                <h5>Recent Schemes Overview</h5>
                <p>
                    Below the Circle information, you can view the
                    <strong> Recent Schemes Overview</strong>, which provides an overview
                    of recently available schemes.
                </p>
            </>
        ),
    },
    {
        id: "profile",
        title: "3. Profile",
        icon: "bi bi-person-circle",
        content: (
            <>
                <p>
                    The Profile section allows you to view your personal and
                    account-related information.
                </p>
                <ol>
                    <li>Click your profile icon in the top navigation bar.</li>
                    <li>Select <strong>Profile</strong>.</li>
                    <li>Your registered profile information will be displayed.</li>
                </ol>
            </>
        ),
    },
    {
        id: "master-forms",
        title: "4. Master Forms",
        icon: "bi bi-file-earmark-text",
        content: (
            <>
                <p>
                    The Master Forms section allows users to enter and manage
                    infrastructure development project information under different
                    schemes.
                </p>

                <h5>4.1 Open a Scheme Form</h5>
                <ol>
                    <li>Open the sidebar navigation.</li>
                    <li>Click <strong>Master Forms</strong>.</li>
                    <li>You will see the available scheme options.</li>
                    <li>Select the scheme for which you want to enter or view project information.</li>
                    <li>The corresponding scheme form will open.</li>
                </ol>

                <h5>4.2 Fill Out the Form</h5>

                <p><strong>Step 1: Enter Work ID</strong></p>
                <ul>
                    <li>Enter the Work ID in the designated field.</li>
                    <li>The Work ID must be unique and should not already exist in the system.</li>
                </ul>

                <p><strong>Step 2: Select Circle and District</strong></p>
                <ul>
                    <li>Select the required Circle.</li>
                    <li>Select the corresponding District.</li>
                </ul>

                <p><strong>Step 3: Select Engineer Details</strong></p>
                <ul>
                    <li>Select Junior Engineer (JE).</li>
                    <li>Select Deputy Engineer (DE).</li>
                    <li>Select Executive Engineer (EE).</li>
                </ul>
                <p>
                    The engineer names displayed in the dropdowns are based on the
                    records stored in the database by the Superintending Engineer (SE).
                </p>

                <p><strong>Step 4: Select MLA and MP</strong></p>
                <ul>
                    <li>Select the required MLA.</li>
                    <li>Select the required MP.</li>
                </ul>
                <p>
                    After selecting the MLA and MP, the corresponding
                    <strong> Constituency</strong> will be generated automatically.
                </p>

                <p><strong>Step 5: Enter Other Project Information</strong></p>
                <p>Fill in the remaining required project details in the form.</p>

                <p><strong>Step 6: Enter Expenditure Details</strong></p>
                <p>Complete the Expenditure Details (Rs. Lakhs) section.</p>

                <p><strong>Step 7: Enter Work Progress Information</strong></p>
                <p>Complete the following sections:</p>
                <ul>
                    <li>Work Progress Count</li>
                    <li>Project Financial &amp; Progress</li>
                </ul>

                <h5>4.3 Save the Form</h5>
                <ol>
                    <li>Review all the entered information.</li>
                    <li>Click the <strong>Save</strong> button.</li>
                    <li>The system will process and save the form information.</li>
                    <li>A confirmation message will appear after successful saving.</li>
                </ol>

                <div className="guide-note">
                    <strong>Important:</strong> Check the entered information before
                    saving the form.
                </div>

                <h5>4.4 Reset the Form</h5>
                <ol>
                    <li>Click the <strong>Reset</strong> button provided below the form.</li>
                    <li>The entered form values will be cleared.</li>
                    <li>You can enter the project information again.</li>
                </ol>

                <div className="guide-warning">
                    <strong>Warning:</strong> Use the Reset button carefully because it
                    clears the current form entries.
                </div>
            </>
        ),
    },

    {
        id: "reports",
        title: "5. Reports",
        icon: "bi bi-file-earmark-bar-graph",
        content: (
            <>
                <p>
                    The Reports module allows users to generate and view project reports
                    based on different report categories, schemes, and filter criteria.
                </p>

                <h5>5.1 Select Report Category</h5>

                <p>
                    When you open the Reports page, you will see four available
                    report categories:
                </p>

                <ul>
                    <li><strong>Master Reports:</strong> Select this option to access Master Reports.</li>
                    <li><strong>Individual Reports:</strong> Select this option to access Individual Reports.</li>
                    <li><strong>Abstract Reports:</strong> Select this option to access Abstract Reports.</li>
                    <li><strong>All Reports:</strong> Select this option to access All Reports.</li>
                </ul>

                <p>
                    Click the report category you want to generate.
                </p>

                <h5>5.2 Select Scheme</h5>

                <ol>
                    <li>After selecting a report category, you will see the available scheme options.</li>
                    <li>Select the scheme for which you want to generate the report.</li>
                    <li>The corresponding report page will open.</li>
                </ol>

                <h5>5.3 Apply Report Filters</h5>

                <p>
                    The report page provides different dropdown filters to help you
                    retrieve specific project information.
                </p>

                <p><strong>Available filters:</strong></p>

                <ol>
                    <li>
                        <strong>Circle:</strong> Select the required Circle.
                    </li>
                    <li>
                        <strong>Budget Year:</strong> Select the required financial budget year.
                    </li>
                    <li>
                        <strong>Work Approval Year:</strong> Select the year in which
                        the work was approved.
                    </li>
                    <li>
                        <strong>District:</strong> Select the required District.
                    </li>
                    <li>
                        <strong>Work Name:</strong> Select the project or work name.
                    </li>
                    <li>
                        <strong>Executive Engineer (EE):</strong> Select the required
                        Executive Engineer.
                    </li>
                    <li>
                        <strong>Deputy Engineer (DE):</strong> Select the required
                        Deputy Engineer.
                    </li>
                    <li>
                        <strong>Junior Engineer (JE):</strong> Select the required
                        Junior Engineer.
                    </li>
                    <li>
                        <strong>MLA:</strong> Select the required Member of Legislative Assembly.
                    </li>
                    <li>
                        <strong>MP:</strong> Select the required Member of Parliament.
                    </li>
                    <li>
                        <strong>Civil Contractor:</strong> Select the required Civil Contractor.
                    </li>
                    <li>
                        <strong>Electrical Contractor:</strong> Select the required
                        Electrical Contractor.
                    </li>
                    <li>
                        <strong>Architect:</strong> Select the required Architect.
                    </li>
                    <li>
                        <strong>Furniture Contractor:</strong> Select the required
                        Furniture Contractor.
                    </li>
                    <li>
                        <strong>Work Status:</strong> Select the required work status
                        from the dropdown.
                    </li>
                </ol>

                <div className="guide-note">
                    <strong>Note:</strong> You can use one filter or multiple filters
                    together to retrieve the required project records.
                </div>

                <h5>5.4 Generate Report</h5>

                <ol>
                    <li>Select the required filter values from the dropdowns.</li>
                    <li>Click the <strong>Apply Filter</strong> button.</li>
                    <li>The system will display the records matching your selected filters.</li>
                    <li>Review the generated report below the filter section.</li>
                </ol>

                <h5>5.5 View All Records</h5>

                <p>
                    If you want to view all available records without applying
                    any specific filter:
                </p>

                <ol>
                    <li>Leave all dropdown filters unselected.</li>
                    <li>Click the <strong>Apply Filter</strong> button.</li>
                    <li>The system will display all available records for the selected report.</li>
                </ol>

                <h5>5.6 Clear Filters</h5>

                <p>
                    If you want to remove the selected filter values:
                </p>

                <ol>
                    <li>Click the <strong>Clear Filter</strong> button.</li>
                    <li>All selected filter values will be cleared.</li>
                    <li>You can select new filters and generate another report.</li>
                </ol>

                <h5>5.7 Select Columns</h5>

                <p>
                    The Select Columns option allows you to customize which columns
                    are displayed in the generated report.
                </p>

                <ol>
                    <li>Click the <strong>Select Columns</strong> option.</li>
                    <li>A list of available report columns will appear.</li>
                    <li>Uncheck the columns you do not want to display.</li>
                    <li>Keep the required columns selected.</li>
                    <li>The report will display the selected columns according to
                        the application's column selection functionality.</li>
                </ol>

                <div className="guide-note">
                    <strong>Tip:</strong> Use Select Columns to display only the
                    information you need, making the report easier to read.
                </div>
            </>
        )
    },

    {
        id: "charts",
        title: "6. Charts",
        icon: "bi bi-bar-chart-line",
        content: (
            <>
                <p>
                    The Charts section provides graphical representations of project
                    information to help users understand and analyze project data.
                </p>

                <h5>How to Access Charts</h5>
                <ol>
                    <li>Open the sidebar navigation.</li>
                    <li>Click on <strong>Charts</strong>.</li>
                    <li>The available charts will be displayed.</li>
                    <li>View the graphical information to understand project statistics.</li>
                </ol>

                <div className="guide-note">
                    <strong>Note:</strong> The information displayed depends on the
                    available project records and your assigned data permissions.
                </div>
            </>
        )
    },

    {
        id: "users",
        title: "7. Users",
        icon: "bi bi-people",
        content: (
            <>
                <p>
                    The Users section allows authorized users to view the registered
                    administrative users in the system.
                </p>

                <h5>How to Access Users</h5>
                <ol>
                    <li>Open the sidebar navigation.</li>
                    <li>Click on <strong>Users</strong>.</li>
                    <li>The registered users list will be displayed.</li>
                    <li>View the available user information in the list.</li>
                </ol>

                <div className="guide-note">
                    <strong>Note:</strong> User management actions depend on the
                    permissions assigned to your account.
                </div>
            </>
        )
    },

    {
        id: "settings",
        title: "8. Settings (Superintending Engineer Only)",
        icon: "bi bi-gear",
        content: (
            <>
                <div className="guide-warning">
                    <strong>Access restriction:</strong> The Settings section is
                    accessible only to the Superintending Engineer (SE).
                </div>

                <p>
                    The Master Settings section allows the SE to manage the basic
                    information required by the NHM Admin Dashboard.
                </p>

                <h5>8.1 Available Settings Options</h5>
                <ul>
                    <li><strong>Circle:</strong> Add and manage Circle information.</li>
                    <li><strong>District:</strong> Add and manage District information.</li>
                    <li><strong>Scheme:</strong> Add and manage Scheme information.</li>
                    <li><strong>Add User:</strong> Register new administrative users.</li>
                    <li><strong>Contractor:</strong> Add and manage contractor information.</li>
                    <li><strong>Add MLA/MP:</strong> Add and manage MLA and MP information.</li>
                </ul>

                <h5>8.2 Add Circle</h5>
                <ol>
                    <li>Open <strong>Settings</strong> from the sidebar.</li>
                    <li>Click on the <strong>Circle</strong> option.</li>
                    <li>The Circle management page will open.</li>
                    <li>Enter the required Circle information.</li>
                    <li>Save the information to add the Circle.</li>
                </ol>

                <h5>8.3 Add District</h5>
                <ol>
                    <li>Open the <strong>District</strong> option in Master Settings.</li>
                    <li>Select the Circle to which the District belongs.</li>
                    <li>If the required Circle is not available, add it first using the Circle option.</li>
                    <li>Enter the required District information.</li>
                    <li>Save the information to add the District.</li>
                </ol>

                <div className="guide-note">
                    <strong>Important:</strong> Add the required Circle before adding
                    a District associated with that Circle.
                </div>

                <h5>8.4 Add Scheme</h5>
                <ol>
                    <li>Open the <strong>Scheme</strong> option.</li>
                    <li>Enter the required Scheme information.</li>
                    <li>Save the information to add the Scheme.</li>
                </ol>

                <h5>8.5 Add User</h5>
                <p>
                    The Add User option allows the SE to register new users and
                    assign their designations and Circle information.
                </p>

                <p><strong>Follow these steps:</strong></p>
                <ol>
                    <li>Open <strong>Add User</strong> under Master Settings.</li>
                    <li>Enter the user's First Name, Middle Name and Surname.</li>
                    <li>All three name fields are mandatory.</li>
                    <li>Enter the user's 10-digit mobile number.</li>
                    <li>Enter the user's Email address.</li>
                    <li>Select the appropriate Designation.</li>
                    <li>Select the required Circle.</li>
                    <li>Add the user's photograph if available.</li>
                    <li>Complete the remaining required fields and save the user information.</li>
                </ol>

                <p><strong>Available Designations:</strong></p>
                <ul>
                    <li>Superintending Engineer</li>
                    <li>Executive Engineer</li>
                    <li>Deputy Engineer</li>
                    <li>Junior Engineer</li>
                    <li>Assistant Engineer</li>
                    <li>Amdar</li>
                    <li>Khasdar</li>
                    <li>Clerk</li>
                    <li>Sectional Engineer</li>
                    <li>Assistant Engineer Class-1</li>
                    <li>Assistant Engineer Class-2</li>
                    <li>Divisional Accountant</li>
                    <li>Senior Auditor</li>
                    <li>Senior Clerk</li>
                    <li>Junior Clerk</li>
                    <li>Contractor</li>
                    <li>Other</li>
                </ul>

                <p><strong>Automatic Username Generation</strong></p>
                <p>
                    The system automatically generates a username based on the
                    user information and the application's username generation rules.
                    You do not need to manually create the username.
                </p>

                <p><strong>Users List</strong></p>
                <p>
                    Below the Add User form, you can view the registered users list
                    and their available information.
                </p>

                <h5>8.6 Add Contractor</h5>
                <ol>
                    <li>Open the <strong>Contractor</strong> option in Master Settings.</li>
                    <li>The Contractor management page will open.</li>
                    <li>Enter the required contractor information.</li>
                    <li>Save the information to add the contractor.</li>
                </ol>

                <h5>8.7 Add MLA/MP</h5>
                <ol>
                    <li>Open the <strong>Add MLA/MP</strong> option.</li>
                    <li>Select the required type: MLA or MP.</li>
                    <li>Enter the required information.</li>
                    <li>Save the information to add the MLA or MP record.</li>
                </ol>

                <div className="guide-note">
                    <strong>Important:</strong> Circle, District, Scheme, User,
                    Contractor and MLA/MP master information is used by other
                    modules of the application wherever applicable.
                </div>
            </>
        )
    },
    

    {
        id: "other-options",
        title: "9. Other Important Options",
        icon: "bi bi-info-circle",
        content: (
            <>
                <h5>9.1 Privacy Policy</h5>
                <p>
                    View the application's privacy policy to understand how user
                    information and data are handled.
                </p>

                <h5>9.2 Terms & Conditions</h5>
                <p>
                    Read the terms and conditions governing the use of the NHM Admin Dashboard.
                </p>

                <h5>9.3 Help</h5>
                <p>
                    Access help information and guidance for using the application.
                </p>

                <h5>9.4 Organization Structure</h5>
                <p>
                    View the organizational hierarchy and structure related to the
                    department.
                </p>

                <h5>9.5 User Guide</h5>
                <p>
                    Access step-by-step instructions explaining how to use different
                    modules and features of the NHM Admin Dashboard.
                </p>

                <h5>9.6 Logout</h5>
                <p>
                    Click Logout to securely end your current session and exit
                    the application.
                </p>
            </>
        )
    },


];

export default function UserGuide() {
    const [activeSection, setActiveSection] = useState(null);

    const toggleSection = (id) => {
        setActiveSection((previous) => previous === id ? null : id);
    };

    return (
        <div className="user-guide-page">
            <div className="user-guide-header">
                <div>
                    <span className="guide-subtitle">HELP & DOCUMENTATION</span>
                    <h2>NHM Admin Dashboard - User Guide</h2>
                    <p>
                        Learn how to use different modules and features of the application.
                    </p>
                </div>
                <i className="bi bi-book-half guide-header-icon"></i>
            </div>

            <div className="guide-intro">
                <i className="bi bi-info-circle"></i>
                <span>
                    Select any section below to view its instructions and understand
                    how that feature works.
                </span>
            </div>

            <div className="guide-sections">
                {guideSections.map((section) => {
                    const isOpen = activeSection === section.id;

                    return (
                        <div className={`guide-card ${isOpen ? "active" : ""}`} key={section.id}>
                            <button
                                className="guide-card-heading"
                                onClick={() => toggleSection(section.id)}
                                aria-expanded={isOpen}
                            >
                                <span className="guide-heading-left">
                                    <span className="guide-icon">
                                        <i className={section.icon}></i>
                                    </span>
                                    <span>{section.title}</span>
                                </span>

                                <i className={`bi ${isOpen ? "bi-chevron-up" : "bi-chevron-down"} guide-arrow`}></i>
                            </button>

                            {isOpen && (
                                <div className="guide-card-content">
                                    {section.content}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            <div className="guide-footer">
                <i className="bi bi-question-circle"></i>
                Need help? Contact your system administrator.
            </div>
        </div>
    );
}
